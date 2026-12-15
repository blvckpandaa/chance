import pytest
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import User
from accounts.staff import PLATFORM_CODE, issue_credentials
from clinics.models import Clinic, Doctor
from core.permissions import Role

LOGIN = "/api/auth/staff/login/"
CHANGE = "/api/auth/staff/password/"
REFRESH = "/api/auth/refresh/"
DOCTORS = "/api/clinic/doctors/"
CLINICS = "/api/admin/clinics/"


@pytest.fixture(autouse=True)
def clear():
    cache.clear()
    yield
    cache.clear()


def as_user(user):
    client = APIClient()
    client.force_authenticate(user)
    return client


def with_token(token):
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


def post(url, data):
    return APIClient().post(url, data, format="json")


@pytest.fixture
def clinic():
    return Clinic.objects.create(name="А")


@pytest.fixture
def manager(clinic):
    return User.objects.create_user("+998907700001", role=Role.CLINIC_ADMIN, clinic=clinic)


@pytest.fixture
def owner():
    return User.objects.create_user("+998907700002", role=Role.SUPERADMIN)


def test_login_is_bound_to_the_clinic_and_the_account(manager, clinic):
    data = issue_credentials(manager)
    for mismatch in [
        {"clinic_code": Clinic.objects.create(name="Б").code},
        {"clinic_code": PLATFORM_CODE},
        {"login": manager.phone},
        {"password": "incorrect"},
    ]:
        response = post(LOGIN, {**data, **mismatch})
        assert response.status_code == 401
        assert response.json() == {"detail": "invalid_credentials"}
    response = post(LOGIN, {**data, "clinic_code": clinic.code.lower()})
    assert response.status_code == 200 and response["Cache-Control"] == "no-store"
    session = response.json()
    staff = with_token(session["access"])
    assert session["user"]["role"] == Role.CLINIC_ADMIN
    assert staff.get(DOCTORS).status_code == 200
    assert staff.get(CLINICS).status_code == staff.get("/api/me/profile/").status_code == 403
    assert post(REFRESH, {"refresh": session["refresh"]}).status_code == 200
    clinic.is_active = False
    clinic.save()
    assert staff.get(DOCTORS).status_code == 401
    assert post(LOGIN, data).status_code == 401


def test_old_telegram_staff_tokens_cannot_be_used_or_refreshed(owner):
    legacy = RefreshToken.for_user(owner)
    legacy["role"] = owner.role
    assert with_token(legacy.access_token).get(CLINICS).status_code == 401
    assert post(REFRESH, {"refresh": str(legacy)}).status_code == 401
    data = issue_credentials(owner)
    assert post(LOGIN, {**data, "clinic_code": "OTHER"}).status_code == 401
    session = post(LOGIN, data).json()
    assert with_token(session["access"]).get(CLINICS).status_code == 200


def test_employee_password_change_invalidates_previous_session(manager):
    data = issue_credentials(manager)
    session = post(LOGIN, data).json()
    staff = with_token(session["access"])
    change = {"current_password": data["password"], "new_password": "winter-cloud-5194"}
    assert staff.post(CHANGE, {**change, "current_password": "wrong"}).status_code == 400
    assert staff.post(CHANGE, {**change, "new_password": "123"}).status_code == 400
    result = staff.post(CHANGE, change)
    assert result.status_code == 200
    assert staff.get(DOCTORS).status_code == 401
    assert post(REFRESH, {"refresh": session["refresh"]}).status_code == 401
    assert post(LOGIN, data).status_code == 401
    assert with_token(result.json()["access"]).get(DOCTORS).status_code == 200
    assert post(LOGIN, {**data, "password": change["new_password"]}).status_code == 200


def test_patient_password_or_shared_contact_never_opens_work_account(manager, clinic):
    patient = User.objects.create_user(manager.phone, password="simple-test-only")
    payload = {"clinic_code": clinic.code, "login": patient.login, "password": "simple-test-only"}
    assert post(LOGIN, payload).status_code == 401
    assert as_user(patient).post(CHANGE, {}).status_code == 403


def test_separate_doctor_credentials_only_for_the_managing_clinic(manager, clinic):
    client = as_user(manager)
    other = Clinic.objects.create(name="Б")
    outsider = User.objects.create_user("+998907700003", role=Role.CLINIC_ADMIN, clinic=other)
    payload = {"phone": "+998907700004", "full_name": "Тест"}
    created = client.post(DOCTORS, payload, format="json")
    assert created.status_code == 201 and created["Cache-Control"] == "no-store"
    creds = created.json()["credentials"]
    assert creds["clinic_code"] == clinic.code
    assert "credentials" not in client.get(DOCTORS).json()[0]
    assert post(LOGIN, creds).json()["user"]["role"] == Role.DOCTOR
    url = f"{DOCTORS}{created.json()['id']}/reset-password/"
    assert as_user(outsider).post(url).status_code == 404
    assert as_user(outsider).post(DOCTORS, payload).status_code == 400
    updated = client.post(url).json()["credentials"]
    assert post(LOGIN, creds).status_code == 401
    assert post(LOGIN, updated).status_code == 200
    Doctor.objects.update(is_active=False)
    assert post(LOGIN, updated).status_code == 401


def test_only_owner_can_issue_admin_access(owner, clinic):
    client = as_user(owner)
    path = f"{CLINICS}{clinic.id}/admins/"
    other = Clinic.objects.create(name="Б")
    data = {"phone": "+998907700005"}
    created = client.post(path, data).json()
    assert created["credentials"]["clinic_code"] == clinic.code
    account = User.objects.get(pk=created["id"])
    assert account.check_password(created["credentials"]["password"])
    assert client.post(f"{CLINICS}{other.id}/admins/", data).status_code == 400
    account.refresh_from_db()
    assert account.clinic_id == clinic.id
    listed = next(row for row in client.get(CLINICS).json() if row["id"] == clinic.id)
    assert listed["admins"] == [{"id": account.id, "phone": account.phone, "login": account.login}]
    reset = f"{path}{account.id}/reset-password/"
    assert as_user(account).post(reset).status_code == 403
    assert (
        client.post(f"{CLINICS}{other.id}/admins/{account.id}/reset-password/").status_code == 404
    )
    assert client.post(reset).status_code == 200
    assert post(LOGIN, created["credentials"]).status_code == 401
