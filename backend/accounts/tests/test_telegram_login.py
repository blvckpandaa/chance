import hashlib
import hmac
import json
import re
import time
from importlib import import_module
from unittest.mock import patch
from urllib.parse import urlencode

import pytest
from django.core.cache import cache
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from rest_framework.test import APIClient

from accounts.models import PatientProfile, User
from care.telegram import create_link_token
from core.permissions import Role

UID = 5101234567
PHONE = "+998901234567"
TOKEN = "100:test-key"
START = "/api/auth/telegram/start/"
VERIFY = "/api/auth/telegram/verify/"
HOOK = "/api/telegram/webhook/"


@pytest.fixture(autouse=True)
def configured(settings):
    cache.clear()
    settings.TELEGRAM_BOT_TOKEN = TOKEN
    settings.TELEGRAM_BOT_USERNAME = "chance_test_bot"
    settings.TELEGRAM_WEBHOOK_SECRET = "test-secret"
    settings.SITE_URL = "https://chance.example"
    yield
    cache.clear()


def launch(uid=UID, age=0, query="one"):
    fields = {
        "query_id": query,
        "auth_date": str(int(time.time()) - age),
        "user": json.dumps({"id": uid, "first_name": "Исм"}, ensure_ascii=False),
        "signature": "telegram-signature",
    }
    data = "\n".join(f"{key}={fields[key]}" for key in sorted(fields))
    secret = hmac.digest(b"WebAppData", TOKEN.encode(), "sha256")
    fields["hash"] = hmac.new(secret, data.encode(), hashlib.sha256).hexdigest()
    return urlencode(fields)


def post(path, **data):
    return APIClient().post(path, data, format="json")


def message(index, *, uid=UID, kind="private", **data):
    payload = {
        "update_id": index,
        "message": {
            "from": {"id": uid, "language_code": "ru"},
            "chat": {"type": kind, "id": uid},
            "date": int(time.time()),
            **data,
        },
    }
    return APIClient().post(
        HOOK, payload, format="json", HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN="test-secret"
    )


def contact(index, uid=UID, phone=PHONE, **data):
    return message(index, contact={"user_id": uid, "phone_number": phone}, **data)


@pytest.mark.parametrize("age", [301, -120])
def test_expired_and_future_launch_denied(age):
    assert post(START, init_data=launch(age=age)).status_code == 403


def test_bad_signature_duplicate_and_reuse():
    data = launch()
    for raw in (data.replace("query_id=one", "query_id=two"), data + "&query_id=one", "hash=x"):
        assert post(START, init_data=raw).status_code == 403
    assert post(START, init_data=data).status_code == 200
    assert post(START, init_data=data).status_code == 403


@patch("care.telegram.send_message")
def test_mini_requires_personal_contact_once(send):
    start = post(START, init_data=launch(), language="uz").json()
    assert "url" not in start
    ticket = start["ticket"]
    assert post(VERIFY, ticket=ticket).status_code == 202
    contact(1, kind="group")
    assert post(VERIFY, ticket=ticket).status_code == 202
    assert post(HOOK, message={}).status_code == 403
    for idx, kwargs in enumerate(
        ({"uid": UID + 1}, {"phone": "+123"}, {"forward_origin": {"type": "user"}}), start=2
    ):
        contact(idx, **kwargs)
        assert post(VERIFY, ticket=ticket).status_code == 400
    assert not User.objects.exists()
    contact(5)
    result = post(VERIFY, ticket=ticket)
    assert result.status_code == 200
    assert result.json()["created"]
    user = User.objects.get(telegram_user_id=UID)
    assert user.phone == PHONE and user.language == "uz" and user.role == Role.PATIENT
    assert not user.telegram_chat_id
    assert not PatientProfile.objects.get(user=user).consent_given
    assert post(VERIFY, ticket=ticket).status_code == 400
    repeat = post(START, init_data=launch(query="next"))
    assert repeat.json()["user"]["id"] == user.pk
    assert not repeat.json()["created"]
    user.is_active = False
    user.save()
    assert post(START, init_data=launch(query="blocked")).status_code == 403


def test_mini_opens_personal_account_when_phone_is_also_used_by_staff():
    admin = User.objects.create_user(phone=PHONE, role=Role.SUPERADMIN)
    ticket = post(START, init_data=launch()).json()["ticket"]
    contact(1)
    result = post(VERIFY, ticket=ticket).json()
    user = User.objects.get(telegram_user_id=UID)
    assert user.pk != admin.pk and user.role == Role.PATIENT
    assert result["user"]["id"] == user.pk
    assert result["user"]["clinic"] is None
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {result['access']}")
    assert client.get("/api/me/profile/").status_code == 200
    assert client.get("/api/admin/clinics/").status_code == 403
    assert client.get("/api/clinic/doctors/").status_code == 403
    assert post(START, init_data=launch(query="again")).json()["user"]["id"] == user.pk
    admin.refresh_from_db()
    assert admin.role == Role.SUPERADMIN and admin.telegram_user_id is None


def test_migrated_superadmin_launches_mini_app_as_patient_without_sharing_contact_again():
    # Reproduce an existing verified staff account just before the data migration.
    migration = import_module("accounts.migrations.0007_split_verified_accounts")
    before = MigrationExecutor(connection).loader.project_state(migration.Migration.dependencies)
    old_user = before.apps.get_model("accounts", "User").objects.create(
        phone=PHONE, role=Role.SUPERADMIN, telegram_user_id=UID, language="uz"
    )
    migration.separate_identities(before.apps, connection.schema_editor())

    result = post(START, init_data=launch()).json()
    admin = User.objects.get(pk=old_user.pk)
    patient = User.objects.get(telegram_user_id=UID)
    assert admin.role == Role.SUPERADMIN and admin.telegram_user_id is None
    assert patient.role == Role.PATIENT and patient.phone == admin.phone
    assert result["user"]["id"] == patient.pk and result["user"]["language"] == "uz"
    assert not result["user"]["profile"]["consent_given"]
    assert not patient.has_usable_password()


@patch("care.telegram.send_message")
def test_web_verification_uses_only_the_personal_account(send):
    admin = User.objects.create_user(phone=PHONE, role=Role.SUPERADMIN, telegram_chat_id=str(UID))
    start = post(START, language="uz").json()
    assert start["ticket"] not in start["url"]
    deep = start["url"].split("?start=")[1]
    assert message(1, text="/start " + deep).status_code == 200
    assert send.call_args.kwargs["markup"]["keyboard"][0][0]["request_contact"]
    contact(2)
    code = re.search(r"[0-9]{6}", send.call_args.args[1])[0]
    contact(2)
    assert send.call_count == 2
    assert post(VERIFY, ticket=post(START).json()["ticket"], code=code).status_code == 400
    assert post(VERIFY, ticket=start["ticket"]).status_code == 400
    result = post(VERIFY, ticket=start["ticket"], code=code)
    assert result.json()["user"]["role"] == Role.PATIENT
    patient = User.objects.get(role=Role.PATIENT, phone=PHONE)
    assert patient.telegram_user_id == UID and patient.language == "uz"
    assert PatientProfile.objects.filter(user=patient).exists()
    admin.refresh_from_db()
    assert admin.telegram_user_id is None and admin.language == "ru"
    assert not PatientProfile.objects.filter(user=admin).exists()
    assert post(VERIFY, ticket=start["ticket"], code=code).status_code == 400
    new_start = post(START).json()
    message(3, text="/start " + new_start["url"].split("?start=")[1])
    assert send.call_args.kwargs["markup"]["remove_keyboard"]
    new_code = re.search(r"[0-9]{6}", send.call_args.args[1])[0]
    for _ in range(5):
        wrong = "111111" if new_code != "111111" else "000000"
        assert post(VERIFY, ticket=new_start["ticket"], code=wrong).status_code == 400
    assert post(VERIFY, ticket=new_start["ticket"], code=new_code).status_code == 400


def test_different_telegram_identity_cannot_take_over_number():
    user = User.objects.create_user(phone=PHONE, telegram_user_id=UID + 1)
    ticket = post(START, init_data=launch()).json()["ticket"]
    contact(1)
    assert post(VERIFY, ticket=ticket).status_code == 403
    user.refresh_from_db()
    assert user.telegram_user_id == UID + 1


@patch("care.telegram.send_message")
def test_reminder_token_for_non_patient_is_ignored(send):
    staff = User.objects.create_user(phone=PHONE, role=Role.SUPERADMIN)
    token = create_link_token(staff.pk)
    assert message(1, text=f"/start {token}").status_code == 200
    staff.refresh_from_db()
    assert not staff.telegram_chat_id
    send.assert_not_called()


def test_no_demo_sms_in_production(settings):
    settings.DJANGO_ENV = "prod"
    settings.ESKIZ_EMAIL = ""
    assert APIClient().get("/api/auth/methods/").json() == {"sms": False, "telegram": True}
    assert post("/api/auth/otp/request/", phone=PHONE).status_code == 503
    assert post("/api/auth/otp/verify/", phone=PHONE, code="111111").status_code == 503
    assert not User.objects.exists()
    settings.TELEGRAM_WEBHOOK_SECRET = ""
    assert post(START).status_code == 503


@patch("care.telegram.send_message")
def test_private_start_opens_web_app(send):
    message(88, text="/start")
    button = send.call_args.kwargs["markup"]["inline_keyboard"][0][0]
    assert button["web_app"]["url"] == "https://chance.example/telegram"
    assert "пациентки" in button["text"]
