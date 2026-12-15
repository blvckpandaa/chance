from datetime import date, timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import PatientProfile, User
from care.models import Appointment
from clinics.models import Clinic, Doctor
from core.permissions import Role
from risk.models import RiskAssessment
from screening.models import DoctorReport, Mammogram


def client(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def clinic():
    return Clinic.objects.create(name="Клиника А")


@pytest.fixture
def admin_user(clinic):
    return User.objects.create_user("+998903000001", role=Role.CLINIC_ADMIN, clinic=clinic)


@pytest.fixture
def superadmin():
    return User.objects.create_user("+998903000000", role=Role.SUPERADMIN)


def test_clinic_admin_manages_doctors(admin_user, clinic):
    c = client(admin_user)
    new = {"phone": "+998903000010", "full_name": "Др. Ахмедова"}
    resp = c.post("/api/clinic/doctors/", new, format="json")
    assert resp.status_code == 201, resp.content
    doc_id = resp.json()["id"]
    user = User.objects.get(phone="+998903000010")
    assert user.role == Role.DOCTOR and user.clinic_id == clinic.id
    assert [d["full_name"] for d in c.get("/api/clinic/doctors/").json()] == ["Др. Ахмедова"]
    resp = c.patch(f"/api/clinic/doctors/{doc_id}/", {"is_active": False}, format="json")
    assert resp.status_code == 200
    user.refresh_from_db()
    assert user.is_active is False


def test_clinic_admin_cannot_touch_other_clinic(admin_user):
    other = Clinic.objects.create(name="Клиника Б")
    u = User.objects.create_user("+998903000020", role=Role.DOCTOR, clinic=other)
    d = Doctor.objects.create(user=u, clinic=other, full_name="X")
    c = client(admin_user)
    assert c.patch(f"/api/clinic/doctors/{d.id}/", {"is_active": False},
                   format="json").status_code == 404  # fmt: skip
    assert c.get("/api/clinic/doctors/").json() == []


def test_doctor_gets_separate_identity_for_patient_phone(admin_user):
    patient = User.objects.create_user("+998903000030", role=Role.PATIENT)
    resp = client(admin_user).post(
        "/api/clinic/doctors/", {"phone": "+998903000030", "full_name": "X"}, format="json"
    )
    assert resp.status_code == 201
    patient.refresh_from_db()
    assert patient.role == Role.PATIENT and not patient.clinic_id
    assert Doctor.objects.get().user_id != patient.id
    assert resp.json()["credentials"]["login"] != patient.login


def test_doctor_and_patient_have_no_access(clinic):
    doc = User.objects.create_user("+998903000040", role=Role.DOCTOR, clinic=clinic)
    assert client(doc).get("/api/clinic/stats/").status_code == 403
    assert client(doc).get("/api/admin/clinics/").status_code == 403


def test_superadmin_creates_clinic_and_admin(superadmin):
    c = client(superadmin)
    resp = c.post("/api/admin/clinics/", {"name": "Новая", "city": "Самарканд"}, format="json")
    assert resp.status_code == 201
    cid = resp.json()["id"]
    resp = c.post(f"/api/admin/clinics/{cid}/admins/", {"phone": "+998903000050"}, format="json")
    assert resp.status_code == 201
    assert User.objects.get(phone="+998903000050").role == Role.CLINIC_ADMIN
    assert len(c.get("/api/admin/clinics/").json()) == 1


def _patient(phone, clinic, level=None):
    u = User.objects.create_user(phone, role=Role.PATIENT)
    PatientProfile.objects.create(user=u, clinic=clinic, birth_date=date(1970, 1, 1))
    if level:
        RiskAssessment.objects.create(patient=u, age=55, answers={}, level=level,
                                      recommendation="x")  # fmt: skip
    return u


def test_stats(admin_user, clinic, superadmin):
    doctor = User.objects.create_user("+998903000060", role=Role.DOCTOR, clinic=clinic)
    today = timezone.localdate()
    p1 = _patient("+998903000101", clinic, "high")
    _patient("+998903000102", clinic, "low")
    _patient("+998903000103", clinic, "low")
    p4 = _patient("+998903000104", clinic, "medium")

    def mammo(p):
        return Mammogram.objects.create(patient=p, clinic=clinic, uploaded_by=doctor,
                                        study_date=today, laterality="L", file_format="png",
                                        file="x", preview="x")  # fmt: skip

    # The clinician closes p1 explicitly. A visit alone cannot close a referral.
    r1 = DoctorReport.objects.create(mammogram=mammo(p1), doctor=doctor, birads=4, text="t",
                                     agrees_with_ai=True)  # fmt: skip
    DoctorReport.objects.create(mammogram=mammo(p4), doctor=doctor, birads=0, text="t",
                                agrees_with_ai=False)  # fmt: skip
    Appointment.objects.create(clinic=clinic, doctor=doctor, patient=p1, status="completed",
                               starts_at=r1.created_at + timedelta(days=3))  # fmt: skip

    assert client(admin_user).get("/api/clinic/stats/").json()["followup_completed"] == 0
    assert (
        client(doctor)
        .patch(f"/api/doctor/patients/{p1.id}/journey/", {"stage": "screening"}, format="json")
        .status_code
        == 200
    )

    s = client(admin_user).get("/api/clinic/stats/").json()
    assert s["examinations"] == 2
    assert s["risk_assessed"] == 4
    assert s["risk_levels"] == {"low": 2, "medium": 1, "high": 1, "refer": 0}
    assert s["high_risk_share"] == 25.0
    assert (s["followup_referred"], s["followup_completed"]) == (2, 1)
    assert s["followup_completed_share"] == 50.0
    assert s["ai_agreement_share"] == 50.0
    assert s["birads"] == {"0": 1, "4": 1}

    # Another clinic's data does not leak into this clinic's numbers.
    other = Clinic.objects.create(name="Б")
    _patient("+998903000201", other, "high")
    assert client(admin_user).get("/api/clinic/stats/").json()["risk_assessed"] == 4
    assert client(superadmin).get("/api/clinic/stats/").json()["risk_assessed"] == 5
    by_clinic = client(superadmin).get(f"/api/clinic/stats/?clinic={other.id}").json()
    assert by_clinic["risk_assessed"] == 1


def test_stats_bad_dates(admin_user):
    c = client(admin_user)
    assert c.get("/api/clinic/stats/?from=2026-13-01").status_code == 400
    assert c.get("/api/clinic/stats/?from=2026-06-01&to=2026-01-01").status_code == 400
