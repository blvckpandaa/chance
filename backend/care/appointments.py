"""Appointments: doctors publish slots, patients book, doctors confirm and close."""

from __future__ import annotations

from datetime import datetime, timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import JourneyStage, PatientProfile
from accounts.views import HasConsent
from clinics.models import Clinic
from core.permissions import IsDoctor, IsPatient

from .journey import set_stage
from .models import Appointment, Reminder


class AppointmentSerializer(serializers.ModelSerializer):
    clinic_name = serializers.CharField(source="clinic.name", read_only=True)
    clinic_address = serializers.CharField(source="clinic.address", read_only=True)
    doctor_name = serializers.SerializerMethodField()
    patient_phone = serializers.CharField(source="patient.phone", default=None, read_only=True)
    patient_name = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = ["id", "clinic", "clinic_name", "clinic_address", "doctor_name", "starts_at",
                  "duration_minutes", "status", "reason", "patient_phone",
                  "patient_name"]  # fmt: skip

    def get_doctor_name(self, obj):
        profile = getattr(obj.doctor, "doctor_profile", None)
        return profile.full_name if profile else ""

    def get_patient_name(self, obj):
        profile = getattr(obj.patient, "patient_profile", None) if obj.patient_id else None
        return profile.full_name if profile else ""


class SlotBatchSerializer(serializers.Serializer):
    date = serializers.DateField()
    start = serializers.TimeField()
    end = serializers.TimeField()
    duration_minutes = serializers.IntegerField(min_value=10, max_value=120, default=20)

    def validate(self, data):
        if data["end"] <= data["start"]:
            raise ValidationError({"end": "Конец раньше начала"})
        if data["date"] < timezone.localdate():
            raise ValidationError({"date": "Дата в прошлом"})
        return data


def schedule_appointment_reminder(appt: Appointment) -> None:
    local = timezone.localtime(appt.starts_at)
    day_before = local.date() - timedelta(days=1)
    Reminder.objects.create(
        patient=appt.patient,
        kind=Reminder.Kind.APPOINTMENT,
        scheduled_for=max(day_before, timezone.localdate()),
        payload={
            "when": local.strftime("%d.%m.%Y %H:%M"),
            "place": f"{appt.clinic.name}, {appt.clinic.address}".strip(", "),
            "appointment_id": appt.pk,
        },
    )


def cancel_appointment_reminders(appt: Appointment) -> None:
    Reminder.objects.filter(
        kind=Reminder.Kind.APPOINTMENT,
        status=Reminder.Status.PENDING,
        payload__appointment_id=appt.pk,
    ).update(status=Reminder.Status.CANCELLED)


# --- doctor -----------------------------------------------------------------


class DoctorSlotsView(APIView):
    permission_classes = [IsDoctor]

    def get(self, request):
        qs = Appointment.objects.filter(doctor=request.user).select_related("patient", "clinic")
        if request.query_params.get("upcoming", "1") == "1":
            qs = qs.filter(starts_at__gte=timezone.now() - timedelta(hours=12))
        return Response(AppointmentSerializer(qs[:500], many=True).data)

    def post(self, request):
        if not request.user.clinic_id:
            raise ValidationError("Врач не привязан к клинике")
        ser = SlotBatchSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        tz = timezone.get_current_timezone()
        step = timedelta(minutes=d["duration_minutes"])
        t = datetime.combine(d["date"], d["start"], tz)
        end = datetime.combine(d["date"], d["end"], tz)
        created = []
        while t + step <= end:
            slot, made = Appointment.objects.get_or_create(
                doctor=request.user,
                starts_at=t,
                defaults={
                    "clinic_id": request.user.clinic_id,
                    "duration_minutes": d["duration_minutes"],
                },  # fmt: skip
            )
            if made:
                created.append(slot)
            t += step
        return Response(AppointmentSerializer(created, many=True).data, status=201)


class DoctorAppointmentActionView(APIView):
    permission_classes = [IsDoctor]
    TRANSITIONS = {
        "confirm": ({Appointment.Status.BOOKED}, Appointment.Status.CONFIRMED),
        "complete": (set(Appointment.ACTIVE), Appointment.Status.COMPLETED),
        "no_show": (set(Appointment.ACTIVE), Appointment.Status.NO_SHOW),
        "cancel": (
            {Appointment.Status.FREE, *Appointment.ACTIVE},
            Appointment.Status.CANCELLED,
        ),
    }

    @transaction.atomic
    def post(self, request, pk, action):
        if action not in self.TRANSITIONS:
            return Response(status=404)
        appt = get_object_or_404(
            Appointment.objects.select_for_update(), pk=pk, doctor=request.user
        )
        allowed, target = self.TRANSITIONS[action]
        if appt.status not in allowed:
            raise ValidationError(f"Нельзя выполнить «{action}» в статусе {appt.status}")
        appt.status = target
        appt.save(update_fields=["status"])
        if action == "confirm":
            schedule_appointment_reminder(appt)
        elif action in ("cancel", "no_show"):
            cancel_appointment_reminders(appt)
        return Response(AppointmentSerializer(appt).data)


class JourneySerializer(serializers.Serializer):
    stage = serializers.ChoiceField(JourneyStage.choices)


class DoctorJourneyView(APIView):
    """Doctor moves a patient of their clinic along the path (e.g. diagnosis -> treatment)."""

    permission_classes = [IsDoctor]

    def patch(self, request, patient_id):
        profile = get_object_or_404(
            PatientProfile, user_id=patient_id, clinic_id=request.user.clinic_id
        )
        ser = JourneySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        set_stage(profile, ser.validated_data["stage"])
        return Response({"stage": profile.journey_stage})


# --- patient ----------------------------------------------------------------


class ClinicListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        clinics = Clinic.objects.filter(is_active=True).values("id", "name", "city", "address")
        return Response(list(clinics))


class FreeSlotsView(APIView):
    permission_classes = [IsPatient]

    def get(self, request):
        qs = Appointment.objects.filter(
            status=Appointment.Status.FREE, starts_at__gt=timezone.now()
        ).select_related("clinic", "doctor__doctor_profile")
        if request.query_params.get("clinic"):
            qs = qs.filter(clinic_id=request.query_params["clinic"])
        return Response(AppointmentSerializer(qs[:200], many=True).data)


class BookSerializer(serializers.Serializer):
    slot = serializers.IntegerField()
    reason = serializers.CharField(required=False, allow_blank=True, max_length=200)


class MyAppointmentsView(APIView):
    permission_classes = [IsPatient, HasConsent]

    def get(self, request):
        qs = Appointment.objects.filter(patient=request.user).select_related(
            "clinic", "doctor__doctor_profile"
        )
        return Response(AppointmentSerializer(qs.order_by("-starts_at")[:100], many=True).data)

    @transaction.atomic
    def post(self, request):
        ser = BookSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        slot = (
            Appointment.objects.select_for_update()
            .filter(pk=ser.validated_data["slot"], status=Appointment.Status.FREE)
            .filter(starts_at__gt=timezone.now())
            .first()
        )
        if not slot:
            raise ValidationError({"slot": "Это время уже занято"})
        if Appointment.objects.filter(
            patient=request.user, status__in=Appointment.ACTIVE, starts_at__gt=timezone.now()
        ).exists():
            raise ValidationError(
                {"slot": "У вас уже есть запись. Отмените её, чтобы выбрать другую"}
            )
        slot.patient = request.user
        slot.status = Appointment.Status.BOOKED
        slot.reason = ser.validated_data.get("reason", "")
        slot.booked_at = timezone.now()
        slot.save(update_fields=["patient", "status", "reason", "booked_at"])
        profile = request.user.patient_profile
        if not profile.clinic_id:
            profile.clinic = slot.clinic
            profile.save(update_fields=["clinic", "updated_at"])
        return Response(AppointmentSerializer(slot).data, status=status.HTTP_201_CREATED)


class MyAppointmentCancelView(APIView):
    permission_classes = [IsPatient]

    @transaction.atomic
    def post(self, request, pk):
        appt = get_object_or_404(
            Appointment.objects.select_for_update(),
            pk=pk,
            patient=request.user,
            status__in=Appointment.ACTIVE,
        )
        cancel_appointment_reminders(appt)
        # The slot goes back to the pool so another patient can take it.
        appt.patient = None
        appt.status = Appointment.Status.FREE
        appt.reason = ""
        appt.booked_at = None
        appt.save(update_fields=["patient", "status", "reason", "booked_at"])
        return Response(status=204)
