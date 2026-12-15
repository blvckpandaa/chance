from django.db import transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import PatientProfile, User
from accounts.serializers import PhoneField
from audit.log import audit
from care import journey
from care.schedule import refresh_mammogram_reminder
from core.permissions import IsDoctor, IsPatient, Role

from .followups import current_studies
from .imaging import ImageError, detect_format, encrypted_file, preview_png, read_decrypted
from .models import AIResult, DoctorReport, Mammogram
from .serializers import (
    DoctorReportSerializer,
    MammogramSerializer,
    MammogramUploadSerializer,
    PatientBriefSerializer,
    PatientMammogramSerializer,
)
from .tasks import analyze_mammogram


def doctor_clinic(user):
    if not user.clinic_id:
        raise PermissionDenied("Врач не привязан к клинике")
    return user.clinic


def png_response(data: bytes) -> HttpResponse:
    resp = HttpResponse(data, content_type="image/png")
    resp["Cache-Control"] = "private, no-store"
    return resp


class AttachPatientSerializer(serializers.Serializer):
    phone = PhoneField()
    first_name = serializers.CharField(required=False, allow_blank=True)
    last_name = serializers.CharField(required=False, allow_blank=True)
    birth_date = serializers.DateField(required=False, allow_null=True)


class DoctorPatientsView(APIView):
    """Patients of the doctor's clinic; POST attaches a patient by phone."""

    permission_classes = [IsDoctor]

    def get(self, request):
        clinic = doctor_clinic(request.user)
        qs = PatientProfile.objects.filter(clinic=clinic).select_related("user")
        q = request.query_params.get("q", "").strip()
        if q.startswith("+") or q.isdigit():
            qs = qs.filter(user__phone__contains=q.lstrip("+"))
        profiles = list(qs.order_by("-updated_at")[:500])
        if q and not (q.startswith("+") or q.isdigit()):
            profiles = [p for p in profiles if q.lower() in p.full_name.lower()]  # encrypted
        return Response(PatientBriefSerializer(profiles, many=True).data)

    @transaction.atomic
    def post(self, request):
        clinic = doctor_clinic(request.user)
        ser = AttachPatientSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        user, _ = User.objects.get_or_create(phone=d["phone"], defaults={"role": Role.PATIENT})
        if user.role != Role.PATIENT:
            raise ValidationError({"phone": "Этот номер принадлежит сотруднику"})
        profile, _ = PatientProfile.objects.select_for_update().get_or_create(user=user)
        if profile.clinic_id and profile.clinic_id != clinic.pk:
            raise ValidationError({"phone": "Нельзя изменить клинику пациентки при добавлении"})
        profile.clinic = clinic
        for field in ("first_name", "last_name", "birth_date"):
            if d.get(field) and not getattr(profile, field):
                setattr(profile, field, d[field])
        profile.save()
        audit(request, "patient.attach", obj=profile, patient=user)
        return Response(PatientBriefSerializer(profile).data, status=status.HTTP_201_CREATED)


class DoctorMammogramViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    permission_classes = [IsDoctor]
    serializer_class = MammogramSerializer

    def get_queryset(self):
        qs = Mammogram.objects.filter(clinic=doctor_clinic(self.request.user)).select_related(
            "patient__patient_profile", "ai_result", "report__doctor__doctor_profile"
        )
        params = self.request.query_params
        if params.get("patient"):
            qs = qs.filter(patient_id=params["patient"])
        if params.get("status") == "waiting":
            qs = qs.filter(
                status__in=(Mammogram.Status.ANALYZED, Mammogram.Status.AI_UNAVAILABLE),
                report__isnull=True,
            )
        elif params.get("status"):
            qs = qs.filter(status=params["status"])
        return qs.order_by("-created_at", "-pk")

    def create(self, request):
        clinic = doctor_clinic(request.user)
        ser = MammogramUploadSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        patient = User.objects.filter(phone=d["patient_phone"], role=Role.PATIENT).first()
        profile = getattr(patient, "patient_profile", None) if patient else None
        if not profile or profile.clinic_id != clinic.id:
            raise ValidationError({"patient_phone": "Сначала добавьте пациентку в свою клинику"})
        data = d["file"].read()
        try:
            fmt = detect_format(data)
            preview = preview_png(data)
        except ImageError as exc:
            raise ValidationError({"file": str(exc)}) from exc
        mammo = Mammogram(
            patient=patient,
            clinic=clinic,
            uploaded_by=request.user,
            study_date=d["study_date"],
            laterality=d["laterality"],
            view=d["view"],
            file_format=fmt,
        )
        mammo.file.save("x.enc", encrypted_file(data), save=False)
        mammo.preview.save("x.enc", encrypted_file(preview), save=False)
        mammo.save()
        AIResult.objects.create(mammogram=mammo)
        transaction.on_commit(lambda: analyze_mammogram.delay(mammo.pk))
        refresh_mammogram_reminder(patient)
        return Response(MammogramSerializer(mammo).data, status=status.HTTP_201_CREATED)

    def retrieve(self, request, *args, **kwargs):
        mammo = self.get_object()
        audit(request, "mammogram.view", obj=mammo, patient=mammo.patient)
        return Response(self.get_serializer(mammo).data)

    def _image(self, request, which: str):
        mammo = self.get_object()
        ai = getattr(mammo, "ai_result", None)
        field = mammo.preview if which == "image" else getattr(ai, which, None)
        if not field:
            return Response(status=404)
        audit(request, f"mammogram.{which}", obj=mammo, patient=mammo.patient)
        return png_response(read_decrypted(field))

    @action(detail=True, methods=["get"])
    def image(self, request, pk=None):
        return self._image(request, "image")

    @action(detail=True, methods=["get"])
    def overlay(self, request, pk=None):
        return self._image(request, "overlay")

    @action(detail=True, methods=["get"], url_path="ai-image")
    def ai_image(self, request, pk=None):
        # AIResult.image holds the preprocessed picture the model saw.
        mammo = self.get_object()
        ai = getattr(mammo, "ai_result", None)
        if not ai or not ai.image:
            return Response(status=404)
        audit(request, "mammogram.ai_image", obj=mammo, patient=mammo.patient)
        return png_response(read_decrypted(ai.image))

    @action(detail=True, methods=["post"])
    def reanalyze(self, request, pk=None):
        mammo = self.get_object()
        AIResult.objects.filter(mammogram=mammo).update(status=AIResult.Status.PENDING, error="")
        analyze_mammogram.delay(mammo.pk)
        return Response(status=202)

    @action(detail=True, methods=["post", "put"])
    @transaction.atomic
    def report(self, request, pk=None):
        mammo = self.get_object()
        PatientProfile.objects.select_for_update().get(user_id=mammo.patient_id)
        existing = DoctorReport.objects.filter(mammogram=mammo).first()
        ser = DoctorReportSerializer(existing, data=request.data, context={"mammogram": mammo})
        ser.is_valid(raise_exception=True)
        ser.save(mammogram=mammo, doctor=request.user)
        Mammogram.objects.filter(pk=mammo.pk).update(status=Mammogram.Status.REPORTED)
        audit(request, "report.save", obj=ser.instance, patient=mammo.patient)
        on_report_saved(ser.instance)
        return Response(ser.data, status=200 if existing else 201)


def on_report_saved(report: DoctorReport) -> None:
    journey.on_report(report)


class FollowupListView(APIView):
    """Patients whose latest report asks for additional examination."""

    permission_classes = [IsDoctor]

    def get(self, request):
        clinic = doctor_clinic(request.user)
        active = [s for s in current_studies(clinic_id=clinic.pk).values() if s.open]
        profiles = PatientProfile.objects.select_related("user").filter(
            user_id__in=[s.patient_id for s in active]
        )
        profiles = {p.user_id: p for p in profiles}
        rows = [
            {
                "patient": PatientBriefSerializer(profiles[s.patient_id]).data,
                "mammogram_id": s.mammogram_id,
                "study_date": s.day,
                "birads": s.birads,
                "report_date": s.reported_at,
            }
            for s in active
        ]
        rows.sort(key=lambda x: (-x["birads"], x["report_date"]))
        return Response(rows)


class PatientMammogramsView(APIView):
    permission_classes = [IsAuthenticated, IsPatient]

    def get(self, request):
        qs = Mammogram.objects.filter(patient=request.user, report__isnull=False).select_related(
            "report__doctor__doctor_profile"
        )
        current = current_studies(patient_id=request.user.pk)
        open_ids = {s.mammogram_id for s in current.values() if s.open}
        qs = qs.order_by("-study_date", "-report__created_at", "-pk")
        return Response(
            PatientMammogramSerializer(qs, many=True, context={"open_ids": open_ids}).data
        )


class PatientMammogramImageView(APIView):
    permission_classes = [IsPatient]

    def get(self, request, pk):
        mammo = get_object_or_404(Mammogram, pk=pk, patient=request.user, report__isnull=False)
        audit(request, "mammogram.image", obj=mammo, patient=request.user)
        return png_response(read_decrypted(mammo.preview))
