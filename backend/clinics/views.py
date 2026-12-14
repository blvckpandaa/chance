from datetime import date, timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.serializers import PhoneField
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

    class Meta:
        model = Doctor
        fields = ["id", "full_name", "specialty", "phone", "is_active", "clinic"]
        read_only_fields = ["id", "phone", "clinic"]


class NewDoctorSerializer(serializers.Serializer):
    phone = PhoneField()
    full_name = serializers.CharField(max_length=200)
    specialty = serializers.CharField(max_length=100, default="маммолог")


class ClinicDoctorsView(APIView):
    permission_classes = [IsClinicManager]

    def get(self, request):
        qs = Doctor.objects.select_related("user")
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
        user, created = User.objects.get_or_create(
            phone=d["phone"], defaults={"role": Role.DOCTOR, "clinic_id": clinic_id}
        )
        if not created:
            if user.role != Role.DOCTOR or hasattr(user, "doctor_profile"):
                raise ValidationError({"phone": "Номер уже используется другим аккаунтом"})
            user.clinic_id = clinic_id
            user.save(update_fields=["clinic"])
        doctor = Doctor.objects.create(
            user=user, clinic_id=clinic_id, full_name=d["full_name"], specialty=d["specialty"]
        )
        return Response(DoctorSerializer(doctor).data, status=status.HTTP_201_CREATED)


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


class ClinicSerializer(serializers.ModelSerializer):
    doctors_count = serializers.IntegerField(source="doctors.count", read_only=True)

    class Meta:
        model = Clinic
        fields = ["id", "name", "city", "address", "phone", "is_active", "doctors_count"]


class AdminClinicsView(APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        return Response(ClinicSerializer(Clinic.objects.order_by("name"), many=True).data)

    def post(self, request):
        ser = ClinicSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data, status=status.HTTP_201_CREATED)


class AdminClinicAdminsView(APIView):
    """Superadmin appoints a clinic administrator by phone."""

    permission_classes = [IsSuperAdmin]

    def post(self, request, pk):
        clinic = get_object_or_404(Clinic, pk=pk)
        phone = PhoneField().run_validation(request.data.get("phone"))
        user, created = User.objects.get_or_create(
            phone=phone, defaults={"role": Role.CLINIC_ADMIN, "clinic": clinic}
        )
        if not created:
            if user.role != Role.CLINIC_ADMIN:
                raise ValidationError({"phone": "Номер уже используется другим аккаунтом"})
            user.clinic = clinic
            user.save(update_fields=["clinic"])
        return Response({"id": user.id, "phone": user.phone, "clinic": clinic.id}, status=201)
