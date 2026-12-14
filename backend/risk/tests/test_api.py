from datetime import date

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import PatientProfile, User
from core.permissions import Role
from risk.levels import HIGH, LOW, MEDIUM, next_mammogram_due, recommendation, risk_level

ANSWERS = {
    "had_breast_cancer": False,
    "brca": "no",
    "age_menarche": 13,
    "first_birth": "age",
    "age_first_birth": 24,
    "relatives": 0,
    "biopsies": 0,
}


def birth_for_age(age: int) -> date:
    return date(timezone.localdate().year - age, 1, 1)


def patient_client(age=45, consent=True):
    user = User.objects.create_user("+998907777777", role=Role.PATIENT)
    PatientProfile.objects.create(user=user, birth_date=birth_for_age(age), consent_given=consent)
    client = APIClient()
    client.force_authenticate(user)
    return client, user


def test_assessment_computed_and_in_history():
    client, _ = patient_client()
    resp = client.post("/api/risk/assessments/", ANSWERS, format="json")
    assert resp.status_code == 201, resp.content
    body = resp.json()
    assert body["level"] in {LOW, MEDIUM, HIGH}
    assert 0 < body["five_year_risk"] < body["lifetime_risk"]
    assert body["recommendation"] in {"biennial", "annual", "annual_and_doctor"}
    history = client.get("/api/risk/assessments/").json()
    assert history["count"] == 1 and history["results"][0]["id"] == body["id"]


@pytest.mark.parametrize(
    ("age", "override", "reason"),
    [
        (30, {}, "under_35"),
        (50, {"had_breast_cancer": True}, "history"),
        (50, {"brca": "yes"}, "brca"),
    ],
)
def test_out_of_scope_cases_say_see_doctor(age, override, reason):
    client, _ = patient_client(age=age)
    resp = client.post("/api/risk/assessments/", {**ANSWERS, **override}, format="json")
    assert resp.status_code == 201, resp.content
    body = resp.json()
    assert body["level"] == "refer"
    assert body["refer_reason"] == reason
    assert body["five_year_risk"] is None and body["lifetime_risk"] is None
    assert body["recommendation"] == "see_doctor"


def test_consent_required():
    client, _ = patient_client(consent=False)
    assert client.post("/api/risk/assessments/", ANSWERS, format="json").status_code == 403


def test_birth_date_required():
    client, user = patient_client()
    PatientProfile.objects.filter(user=user).update(birth_date=None)
    client.force_authenticate(User.objects.get(pk=user.pk))
    assert client.post("/api/risk/assessments/", ANSWERS, format="json").status_code == 400


def test_inconsistent_answers_rejected():
    client, _ = patient_client(age=45)
    bad = {**ANSWERS, "age_menarche": 15, "age_first_birth": 14}
    assert client.post("/api/risk/assessments/", bad, format="json").status_code == 400
    bad = {**ANSWERS, "first_birth": "age", "age_first_birth": None}
    assert client.post("/api/risk/assessments/", bad, format="json").status_code == 400


def test_unknown_answers_allowed():
    client, _ = patient_client(age=45)
    answers = {
        **ANSWERS,
        "age_menarche": None,
        "first_birth": "unknown",
        "relatives": None,
        "biopsies": None,
        "brca": "unknown",
    }
    resp = client.post("/api/risk/assessments/", answers, format="json")
    assert resp.status_code == 201 and resp.json()["five_year_risk"] is not None


def test_patients_do_not_see_each_others_history():
    client_a, _ = patient_client()
    client_a.post("/api/risk/assessments/", ANSWERS, format="json")
    other = User.objects.create_user("+998908888888", role=Role.PATIENT)
    PatientProfile.objects.create(user=other, birth_date=date(1975, 1, 1), consent_given=True)
    client_b = APIClient()
    client_b.force_authenticate(other)
    assert client_b.get("/api/risk/assessments/").json()["count"] == 0


def test_doctor_cannot_use_patient_endpoint():
    doctor = User.objects.create_user("+998909999999", role=Role.DOCTOR)
    client = APIClient()
    client.force_authenticate(doctor)
    assert client.get("/api/risk/assessments/").status_code == 403


def test_levels_and_recommendations():
    assert risk_level(1.8, 12, 1.0) == HIGH
    assert risk_level(1.0, 21, 1.0) == HIGH
    assert risk_level(1.0, 16, 1.0) == MEDIUM
    assert risk_level(1.3, 10, 1.0) == MEDIUM
    assert risk_level(0.9, 10, 1.0) == LOW
    assert recommendation(37, LOW).code == "start_at_40"
    assert recommendation(37, HIGH).interval_months == 12
    assert recommendation(50, LOW).interval_months == 24
    assert recommendation(80, LOW).code == "discuss_with_doctor"


def test_next_mammogram_due():
    today = date(2026, 6, 1)
    assert next_mammogram_due(date(1990, 3, 1), LOW, None, today) == date(2030, 3, 1)
    assert next_mammogram_due(date(1970, 3, 1), LOW, date(2025, 9, 1), today) == date(2027, 9, 1)
    assert next_mammogram_due(date(1970, 3, 1), HIGH, date(2024, 1, 1), today) == today
    assert next_mammogram_due(date(1970, 3, 1), "refer", None, today) is None
