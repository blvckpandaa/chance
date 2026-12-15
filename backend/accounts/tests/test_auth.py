import re
from datetime import timedelta
from unittest import mock

import pytest
from django.core.cache import cache
from django.db import connection
from rest_framework.test import APIClient

from accounts.models import OTPCode, PatientProfile, User
from accounts.staff import issue_credentials
from audit.models import AuditLog
from clinics.models import Clinic, Doctor
from core.permissions import Role

PHONE = "+998901234567"


@pytest.fixture(autouse=True)
def _clear_cache():
    cache.clear()


def request_code(client, phone=PHONE):
    with mock.patch("accounts.views.send_sms") as send:
        resp = client.post("/api/auth/otp/request/", {"phone": phone}, format="json")
    assert resp.status_code == 200, resp.content
    return re.search(r"\d{6}", send.call_args[0][1]).group(0)


def login(client, phone=PHONE):
    code = request_code(client, phone)
    resp = client.post("/api/auth/otp/verify/", {"phone": phone, "code": code}, format="json")
    assert resp.status_code == 200, resp.content
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.json()['access']}")
    return resp.json()


def test_new_phone_becomes_patient_with_profile():
    data = login(APIClient(), "90 123 45 67")
    assert data["created"] is True
    assert data["user"]["role"] == Role.PATIENT
    assert data["user"]["phone"] == PHONE
    assert PatientProfile.objects.filter(user__phone=PHONE).exists()


def test_code_is_stored_hashed_and_single_use():
    client = APIClient()
    code = request_code(client)
    otp = OTPCode.objects.get(phone=PHONE)
    assert code not in otp.code_hash
    payload = {"phone": PHONE, "code": code}
    assert client.post("/api/auth/otp/verify/", payload, format="json").status_code == 200
    assert client.post("/api/auth/otp/verify/", payload, format="json").status_code == 400


def test_wrong_code_and_attempt_limit():
    client = APIClient()
    code = request_code(client)
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(OTPCode.MAX_ATTEMPTS):
        resp = client.post("/api/auth/otp/verify/", {"phone": PHONE, "code": wrong}, format="json")
        assert resp.status_code == 400
    resp = client.post("/api/auth/otp/verify/", {"phone": PHONE, "code": code}, format="json")
    assert resp.status_code == 400


def test_expired_code_rejected():
    client = APIClient()
    code = request_code(client)
    OTPCode.objects.update(created_at=OTPCode.objects.get().created_at - timedelta(minutes=10))
    resp = client.post("/api/auth/otp/verify/", {"phone": PHONE, "code": code}, format="json")
    assert resp.status_code == 400


def test_invalid_phone_rejected():
    resp = APIClient().post("/api/auth/otp/request/", {"phone": "12345"}, format="json")
    assert resp.status_code == 400


def test_dev_code_only_in_debug(settings):
    settings.DEBUG = False
    settings.DEV_OTP_CODE = "111111"
    client = APIClient()
    request_code(client)
    resp = client.post("/api/auth/otp/verify/", {"phone": PHONE, "code": "111111"}, format="json")
    # The random code is almost never 111111; the fixed code must not work outside DEBUG.
    if not OTPCode.objects.get(phone=PHONE).used:
        assert resp.status_code == 400
    settings.DEBUG = True
    resp = client.post("/api/auth/otp/verify/", {"phone": PHONE, "code": "111111"}, format="json")
    assert resp.status_code == 200


def test_profile_consent_and_encryption():
    client = APIClient()
    login(client)
    resp = client.patch(
        "/api/me/profile/",
        {"first_name": "Malika", "birth_date": "1980-05-01", "consent_given": True},
        format="json",
    )
    assert resp.status_code == 200, resp.content
    body = resp.json()
    assert body["consent_given"] is True
    assert body["consent_at"] and body["consent_version"]
    assert body["first_name"] == "Malika"
    with connection.cursor() as cur:
        cur.execute("SELECT first_name FROM accounts_patientprofile")
        raw = cur.fetchone()[0]
    assert "Malika" not in raw


def test_profile_rejects_future_birth_date():
    client = APIClient()
    login(client)
    resp = client.patch("/api/me/profile/", {"birth_date": "2999-01-01"}, format="json")
    assert resp.status_code == 400


def test_otp_opens_a_separate_patient_account_for_a_doctor():
    clinic = Clinic.objects.create(name="Клиника 1")
    doctor_user = User.objects.create_user(PHONE, role=Role.DOCTOR, clinic=clinic)
    Doctor.objects.create(user=doctor_user, clinic=clinic, full_name="Dr A")
    credentials = issue_credentials(doctor_user)

    patient = APIClient()
    result = login(patient)
    assert result["created"] is True
    assert result["user"]["role"] == Role.PATIENT
    assert result["user"]["id"] != doctor_user.id
    assert result["user"]["clinic"] is None
    assert patient.get("/api/me/profile/").status_code == 200
    assert patient.get("/api/doctor/patients/").status_code == 403
    assert login(APIClient())["user"]["id"] == result["user"]["id"]
    assert not PatientProfile.objects.filter(user=doctor_user).exists()

    doctor = APIClient()
    work = doctor.post("/api/auth/staff/login/", credentials, format="json")
    assert work.status_code == 200
    assert work.json()["user"]["id"] == doctor_user.pk
    doctor.credentials(HTTP_AUTHORIZATION=f"Bearer {work.json()['access']}")
    assert doctor.get("/api/me/").json()["clinic_name"] == "Клиника 1"
    assert doctor.get("/api/me/profile/").status_code == 403


def test_otp_never_falls_back_to_staff_for_disabled_patient():
    User.objects.create_user(PHONE, role=Role.SUPERADMIN)
    user = User.objects.create_user(PHONE, role=Role.PATIENT, is_active=False)
    client = APIClient()
    body = {"phone": PHONE, "code": request_code(client)}
    response = client.post("/api/auth/otp/verify/", body, format="json")
    assert response.status_code == 403
    assert "access" not in response.json()
    assert not PatientProfile.objects.filter(user=user).exists()


def test_otp_language_and_failure_audit_belong_to_patient_only():
    User.objects.create_user(PHONE, role=Role.CLINIC_ADMIN)
    patient = User.objects.create_user(PHONE, language="uz")
    client = APIClient()
    with mock.patch("accounts.views.send_sms") as send:
        client.post("/api/auth/otp/request/", {"phone": PHONE}, format="json")
    message = send.call_args.args[1]
    assert "bemor kabinetiga" in message
    wrong_code = "000000" if "000000" not in message else "111111"
    body = {"phone": PHONE, "code": wrong_code}
    assert client.post("/api/auth/otp/verify/", body, format="json").status_code == 400
    assert AuditLog.objects.get(action="auth.login_failed").actor == patient


def test_role_cannot_be_changed_by_user():
    client = APIClient()
    login(client)
    client.patch("/api/me/", {"role": Role.SUPERADMIN, "language": "uz"}, format="json")
    user = User.objects.get(phone=PHONE)
    assert user.role == Role.PATIENT
    assert user.language == "uz"


def test_anonymous_gets_401():
    assert APIClient().get("/api/me/").status_code == 401


def test_existing_account_language_changes_only_after_verification():
    c = APIClient()
    login(c)
    c.credentials()
    code = request_code(c, PHONE)
    payload = {"phone": PHONE, "language": "uz", "code": code}
    assert (
        c.post("/api/auth/otp/verify/", dict(payload, code="bad"), format="json").status_code == 400
    )
    assert User.objects.get(phone=PHONE).language == "ru"
    response = c.post("/api/auth/otp/verify/", payload, format="json")
    assert response.json()["user"]["language"] == "uz"
    assert User.objects.get(phone=PHONE).language == "uz"
