from datetime import date, datetime, timedelta
from unittest import mock

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import PatientProfile, User
from care.journey import on_report, schedule_dropout_reminders
from care.models import Appointment, Reminder
from care.tasks import send_due_reminders
from clinics.models import Clinic, Doctor
from core.permissions import Role
from screening.models import DoctorReport, Mammogram


@pytest.fixture
def clinic():
    return Clinic.objects.create(name="Клиника А", address="ул. Навои, 1")


@pytest.fixture
def doctor_user(clinic):
    user = User.objects.create_user("+998902000001", role=Role.DOCTOR, clinic=clinic)
    Doctor.objects.create(user=user, clinic=clinic, full_name="Др. Юсупова")
    return user


@pytest.fixture
def patient_user(clinic):
    user = User.objects.create_user("+998902000002", role=Role.PATIENT)
    PatientProfile.objects.create(
        user=user, birth_date=date(1970, 1, 1), consent_given=True, clinic=clinic
    )
    return user


def client(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


def tomorrow():
    return timezone.localdate() + timedelta(days=1)


def test_slots_booking_confirmation_and_reminder(doctor_user, patient_user, clinic):
    doc, pat = client(doctor_user), client(patient_user)
    resp = doc.post(
        "/api/doctor/slots/",
        {"date": tomorrow(), "start": "09:00", "end": "10:00", "duration_minutes": 20},
        format="json",
    )
    assert resp.status_code == 201 and len(resp.json()) == 3
    # repeat does not duplicate
    doc.post("/api/doctor/slots/", {"date": tomorrow(), "start": "09:00", "end": "10:00"},
             format="json")  # fmt: skip
    assert Appointment.objects.count() == 3

    free = pat.get(f"/api/slots/?clinic={clinic.id}").json()
    assert len(free) == 3 and free[0]["doctor_name"] == "Др. Юсупова"
    slot = free[0]["id"]
    booked = pat.post("/api/me/appointments/", {"slot": slot}, format="json")
    assert booked.status_code == 201 and booked.json()["status"] == "booked"
    assert len(pat.get("/api/slots/").json()) == 2
    # double booking is refused
    other = User.objects.create_user("+998902000003", role=Role.PATIENT)
    PatientProfile.objects.create(user=other, consent_given=True)
    assert (
        client(other).post("/api/me/appointments/", {"slot": slot}, format="json").status_code
        == 400
    )
    # one active appointment per patient
    assert pat.post("/api/me/appointments/", {"slot": free[1]["id"]},
                    format="json").status_code == 400  # fmt: skip

    assert doc.post(f"/api/doctor/appointments/{slot}/confirm/").status_code == 200
    # the doctor's schedule names the patient, not only her phone
    PatientProfile.objects.filter(user=patient_user).update(first_name="Малика")
    mine = next(a for a in doc.get("/api/doctor/slots/").json() if a["id"] == slot)
    assert mine["patient_name"] == "Малика" and mine["patient_phone"] == patient_user.phone
    reminder = Reminder.objects.get(kind="appointment")
    assert reminder.scheduled_for == max(timezone.localdate(), tomorrow() - timedelta(days=1))
    with mock.patch("care.tasks.send_sms") as sms:
        send_due_reminders(today=reminder.scheduled_for.isoformat())
    assert "Клиника А" in sms.call_args[0][1] and "09:00" in sms.call_args[0][1]


def test_patient_cancel_frees_slot(doctor_user, patient_user, clinic):
    start = timezone.make_aware(datetime.combine(tomorrow(), datetime.min.time())) + timedelta(
        hours=9
    )
    slot = Appointment.objects.create(clinic=clinic, doctor=doctor_user, starts_at=start)
    pat = client(patient_user)
    pat.post("/api/me/appointments/", {"slot": slot.id}, format="json")
    client(doctor_user).post(f"/api/doctor/appointments/{slot.id}/confirm/")
    assert pat.post(f"/api/me/appointments/{slot.id}/cancel/").status_code == 204
    slot.refresh_from_db()
    assert slot.status == "free" and slot.patient is None
    assert Reminder.objects.get(kind="appointment").status == "cancelled"


def test_invalid_transition(doctor_user, clinic):
    slot = Appointment.objects.create(
        clinic=clinic, doctor=doctor_user, starts_at=timezone.now() + timedelta(days=1)
    )
    resp = client(doctor_user).post(f"/api/doctor/appointments/{slot.id}/complete/")
    assert resp.status_code == 400


def _report(patient, doctor, clinic, birads):
    m = Mammogram.objects.create(patient=patient, clinic=clinic, uploaded_by=doctor,
                                 study_date=timezone.localdate(), laterality="L",
                                 file_format="png", file="x", preview="x")  # fmt: skip
    return DoctorReport.objects.create(mammogram=m, doctor=doctor, birads=birads, text="t")


def test_journey_follows_reports(doctor_user, patient_user, clinic):
    profile = patient_user.patient_profile
    on_report(_report(patient_user, doctor_user, clinic, 4))
    profile.refresh_from_db()
    assert profile.journey_stage == "followup"
    on_report(_report(patient_user, doctor_user, clinic, 2))
    profile.refresh_from_db()
    assert profile.journey_stage == "screening"
    on_report(_report(patient_user, doctor_user, clinic, 6))
    profile.refresh_from_db()
    assert profile.journey_stage == "diagnosis"
    resp = client(doctor_user).patch(
        f"/api/doctor/patients/{patient_user.id}/journey/", {"stage": "treatment"}, format="json"
    )
    assert resp.status_code == 200
    profile.refresh_from_db()
    assert profile.journey_stage == "treatment"
    assert client(patient_user).get("/api/me/").json()["profile"]["journey_stage"] == "treatment"


def test_dropout_reminder(doctor_user, patient_user, clinic):
    profile = patient_user.patient_profile
    profile.journey_stage = "followup"
    profile.journey_updated_at = timezone.now() - timedelta(days=40)
    profile.save()
    today = timezone.localdate()
    assert schedule_dropout_reminders(today) == 1
    assert schedule_dropout_reminders(today) == 0  # not again within 14 days
    with mock.patch("care.tasks.send_sms") as sms:
        send_due_reminders(today=today.isoformat())
    assert "дообследование" in sms.call_args[0][1]


def test_no_dropout_if_booked(doctor_user, patient_user, clinic):
    profile = patient_user.patient_profile
    profile.journey_stage = "followup"
    profile.journey_updated_at = timezone.now() - timedelta(days=40)
    profile.save()
    Appointment.objects.create(
        clinic=clinic,
        doctor=doctor_user,
        patient=patient_user,
        status="booked",
        starts_at=timezone.now() + timedelta(days=2),
    )
    assert schedule_dropout_reminders(timezone.localdate()) == 0


def test_no_dropout_before_30_days(patient_user):
    profile = patient_user.patient_profile
    profile.journey_stage = "followup"
    profile.journey_updated_at = timezone.now() - timedelta(days=10)
    profile.save()
    assert schedule_dropout_reminders(timezone.localdate()) == 0
