from datetime import date, timedelta

from django.db import transaction
from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.serializers import PhoneField
from accounts.staff import issue_credentials
from core.permissions import IsClinicManager, IsSuperAdmin, Role

from .models import Clinic, Doctor
from .stats import clinic_stats


def managed_clinic_id(request) -> int | None:
    """Clinic admin: own clinic. Superadmin: ?clinic=ID or None for all."""
    if request.user.role == Role.SUPERADMIN:
        value = request.query_params.get("clinic") or request.data.get("clinic")
        return int(value) if value else None
    if not request.user.clinic_id:
        raise ValidationError("Администратор не привязан к клинике")
    return request.user.clinic_id


class DoctorSerializer(serializers.ModelSerializer):
    phone = serializers.CharField(source="user.phone", read_only=True)
    login = serializers.CharField(source="user.login", read_only=True)
    clinic_code = serializers.CharField(source="clinic.code", read_only=True)

    class Meta:
        model = Doctor
        fields = [
            "id",
            "full_name",
            "specialty",
            "phone",
            "is_active",
            "clinic",
            "login",
            "clinic_code",
        ]
        read_only_fields = ["id", "phone", "clinic"]


class NewDoctorSerializer(serializers.Serializer):
    phone = PhoneField()
    full_name = serializers.CharField(max_length=200)
    specialty = serializers.CharField(max_length=100, default="маммолог")


class ClinicDoctorsView(APIView):
    permission_classes = [IsClinicManager]

    def get(self, request):
        qs = Doctor.objects.select_related("user", "clinic")
        clinic_id = managed_clinic_id(request)
        if clinic_id:
            qs = qs.filter(clinic_id=clinic_id)
        return Response(DoctorSerializer(qs.order_by("full_name"), many=True).data)

    @transaction.atomic
    def post(self, request):
        clinic_id = managed_clinic_id(request)
        if not clinic_id:
            raise ValidationError({"clinic": "Укажите клинику"})
        ser = NewDoctorSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        clinic = get_object_or_404(Clinic, pk=clinic_id, is_active=True)
        user, created = User.objects.get_or_create(
            phone=d["phone"], role=Role.DOCTOR, defaults={"clinic": clinic}
        )
        if not created:
            raise ValidationError({"phone": "Врач с этим номером уже зарегистрирован"})
        doctor = Doctor.objects.create(
            user=user, clinic=clinic, full_name=d["full_name"], specialty=d["specialty"]
        )
        return issued(user, DoctorSerializer(doctor).data)


def issued(user, data=None):
    return Response(
        {**(data or {}), "credentials": issue_credentials(user)},
        status=201 if data else 200,
        headers={"Cache-Control": "no-store"},
    )


class DoctorPasswordReset(APIView):
    permission_classes = [IsClinicManager]

    @transaction.atomic
    def post(self, request, pk):
        users = User.objects.select_for_update().filter(
            role=Role.DOCTOR,
            doctor_profile__pk=pk,
            is_active=True,
            doctor_profile__is_active=True,
            clinic__is_active=True,
        )
        if request.user.role == Role.CLINIC_ADMIN:
            users = users.filter(
                clinic_id=request.user.clinic_id, doctor_profile__clinic_id=request.user.clinic_id
            )
        return issued(get_object_or_404(users))


class ClinicDoctorDetailView(APIView):
    permission_classes = [IsClinicManager]

    def patch(self, request, pk):
        qs = Doctor.objects.all()
        if request.user.role != Role.SUPERADMIN:
            qs = qs.filter(clinic_id=request.user.clinic_id)
        doctor = get_object_or_404(qs, pk=pk)
        ser = DoctorSerializer(doctor, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        # A deactivated doctor cannot log in.
        User.objects.filter(pk=doctor.user_id).update(is_active=doctor.is_active)
        return Response(ser.data)


class StatsView(APIView):
    permission_classes = [IsClinicManager]

    def get(self, request):
        today = timezone.localdate()
        try:
            end = date.fromisoformat(request.query_params.get("to") or today.isoformat())
            start = date.fromisoformat(
                request.query_params.get("from") or (end - timedelta(days=90)).isoformat()
            )
        except ValueError as exc:
            raise ValidationError("Даты в формате ГГГГ-ММ-ДД") from exc
        if start > end:
            raise ValidationError("Начало периода позже конца")
        return Response(clinic_stats(managed_clinic_id(request), start, end))


class ManagerSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "phone", "login"]


class ClinicSerializer(serializers.ModelSerializer):
    doctors_count = serializers.IntegerField(source="doctors.count", read_only=True)
    admins = ManagerSerializer(source="managers", many=True, read_only=True, default=list)

    class Meta:
        model = Clinic
        fields = [
            "id",
            "name",
            "city",
            "region",
            "address",
            "phone",
            "is_active",
            "doctors_count",
            "code",
            "admins",
        ]


class AdminClinicsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        clinics = Clinic.objects.order_by("name").prefetch_related(
            Prefetch(
                "staff", queryset=User.objects.filter(role=Role.CLINIC_ADMIN), to_attr="managers"
            ),
            "doctors",
        )
        return Response(ClinicSerializer(clinics, many=True).data)

    def post(self, request):
        ser = ClinicSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data, status=status.HTTP_201_CREATED)


class ClinicRegionView(APIView):
    permission_classes = [IsSuperAdmin]

    def patch(self, request, pk):
        clinic = get_object_or_404(Clinic, pk=pk)
        serializer = ClinicSerializer(
            clinic, data={"region": request.data.get("region")}, partial=True
        )
        serializer.is_valid(raise_exception=True)
        clinic.region = serializer.validated_data["region"]
        clinic.save(update_fields=["region"])
        return Response({"region": clinic.region})


class AdminClinicAdminsView(APIView):
    """Superadmin appoints a clinic administrator by phone."""

    permission_classes = [IsSuperAdmin]

    @transaction.atomic
    def post(self, request, pk):
        clinic = get_object_or_404(Clinic, pk=pk, is_active=True)
        phone = PhoneField().run_validation(request.data.get("phone"))
        user, created = User.objects.get_or_create(
            phone=phone, role=Role.CLINIC_ADMIN, defaults={"clinic": clinic}
        )
        if not created:
            raise ValidationError({"phone": "Администратор с этим номером уже зарегистрирован"})
        return issued(user, {"id": user.id, "phone": user.phone, "clinic": clinic.id})


class AdminPasswordReset(APIView):
    permission_classes = [IsSuperAdmin]

    @transaction.atomic
    def post(self, request, pk, user_id):
        user = get_object_or_404(
            User.objects.select_for_update(),
            pk=user_id,
            role=Role.CLINIC_ADMIN,
            clinic_id=pk,
            clinic__is_active=True,
            is_active=True,
        )
        return issued(user)
