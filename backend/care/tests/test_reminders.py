from datetime import date, timedelta
from unittest import mock

import pytest
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import PatientProfile, User
from care import telegram
from care.models import Reminder
from care.schedule import refresh_mammogram_reminder
from care.tasks import send_due_reminders
from core.permissions import Role
from risk.models import RiskAssessment

ANSWERS = {
    "had_breast_cancer": False,
    "brca": "no",
    "age_menarche": 14,
    "first_birth": "age",
    "age_first_birth": 22,
    "relatives": 0,
    "biopsies": 0,
}


@pytest.fixture
def patient():
    user = User.objects.create_user("+998901112233", role=Role.PATIENT, language="uz")
    today = timezone.localdate()
    PatientProfile.objects.create(
        user=user, birth_date=date(today.year - 50, 1, 1), consent_given=True
    )
    return user


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


def make_assessment(user, level):
    return RiskAssessment.objects.create(
        patient=user, age=50, answers={}, level=level, recommendation="x"
    )


def test_assessment_creates_mammogram_reminder(patient):
    resp = client_for(patient).post("/api/risk/assessments/", ANSWERS, format="json")
    assert resp.status_code == 201
    reminder = Reminder.objects.get(patient=patient)
    assert reminder.kind == "mammogram_due"
    assert reminder.scheduled_for == timezone.localdate()  # never had a mammogram: now


def test_last_mammogram_moves_due_date(patient):
    make_assessment(patient, "low")
    client = client_for(patient)
    last = timezone.localdate() - timedelta(days=100)
    resp = client.patch("/api/me/screening/", {"last_mammogram_date": last}, format="json")
    assert resp.status_code == 200, resp.content
    body = resp.json()
    expected = date(last.year + 2, last.month, last.day)
    assert body["next_due"] == expected.isoformat()
    pending = Reminder.objects.filter(patient=patient, status="pending")
    assert [r.scheduled_for for r in pending] == [expected]


def test_high_risk_is_annual(patient):
    make_assessment(patient, "high")
    profile = patient.patient_profile
    profile.last_mammogram_date = date(2026, 3, 10)
    profile.save()
    r = refresh_mammogram_reminder(patient, today=date(2026, 6, 1))
    assert r.scheduled_for == date(2027, 3, 10)


def test_refer_cancels_reminder(patient):
    make_assessment(patient, "low")
    refresh_mammogram_reminder(patient, today=date(2026, 6, 1))
    make_assessment(patient, "refer")
    RiskAssessment.objects.filter(level="refer").update(created_at=timezone.now() + timedelta(1))
    assert refresh_mammogram_reminder(patient, today=date(2026, 6, 1)) is None
    assert not Reminder.objects.filter(patient=patient, status="pending").exists()


def test_patient_gets_reminder_on_the_scheduled_day_by_sms(patient):
    day = date(2026, 9, 15)
    Reminder.objects.create(patient=patient, kind="mammogram_due", scheduled_for=day)
    with mock.patch("care.tasks.send_sms") as sms:
        assert send_due_reminders(today=(day - timedelta(days=1)).isoformat()) == 0
        sms.assert_not_called()
        assert send_due_reminders(today=day.isoformat()) == 1
    phone, text = sms.call_args[0]
    assert phone == patient.phone
    assert "mammografiya" in text  # patient's language is Uzbek
    r = Reminder.objects.get(patient=patient)
    assert (r.status, r.sent_via) == ("sent", "sms")
    with mock.patch("care.tasks.send_sms") as sms:
        assert send_due_reminders(today=day.isoformat()) == 0  # not sent twice


def test_telegram_preferred_with_sms_fallback(patient):
    patient.telegram_chat_id = "12345"
    patient.save()
    day = date(2026, 9, 15)
    Reminder.objects.create(patient=patient, kind="mammogram_due", scheduled_for=day)
    with (
        mock.patch("care.tasks.telegram.send_message") as tg,
        mock.patch("care.tasks.send_sms") as sms,
    ):
        send_due_reminders(today=day.isoformat())
    tg.assert_called_once()
    sms.assert_not_called()

    Reminder.objects.create(patient=patient, kind="mammogram_due", scheduled_for=day)
    with (
        mock.patch("care.tasks.telegram.send_message", side_effect=telegram.TelegramError("x")),
        mock.patch("care.tasks.send_sms") as sms,
    ):
        send_due_reminders(today=day.isoformat())
    sms.assert_called_once()


def test_no_reminders_without_consent(patient):
    PatientProfile.objects.filter(user=patient).update(consent_given=False)
    day = date(2026, 9, 15)
    Reminder.objects.create(patient=patient, kind="mammogram_due", scheduled_for=day)
    with mock.patch("care.tasks.send_sms") as sms:
        send_due_reminders(today=day.isoformat())
    sms.assert_not_called()
    assert Reminder.objects.get().status == "cancelled"


def test_failed_sms_retried_then_marked_failed(patient):
    from accounts.sms import SmsError

    day = date(2026, 9, 15)
    Reminder.objects.create(patient=patient, kind="mammogram_due", scheduled_for=day)
    with mock.patch("care.tasks.send_sms", side_effect=SmsError("down")):
        for _ in range(3):
            send_due_reminders(today=day.isoformat())
    r = Reminder.objects.get()
    assert (r.status, r.attempts) == ("failed", 3)


def test_telegram_linking_via_webhook(patient, settings):
    cache.clear()
    settings.TELEGRAM_BOT_USERNAME = "rak_bot"
    settings.TELEGRAM_WEBHOOK_SECRET = "s3cret"
    url = client_for(patient).post("/api/me/telegram-link/").json()["url"]
    assert url.startswith("https://t.me/rak_bot?start=")
    token = url.split("start=")[1]
    update = {
        "update_id": 123,
        "message": {
            "text": f"/start {token}",
            "chat": {"id": 777, "type": "private"},
            "from": {"id": 777},
        },
    }
    anon = APIClient()
    assert anon.post("/api/telegram/webhook/", update, format="json").status_code == 403
    with mock.patch("care.views.telegram.send_message"):
        resp = anon.post(
            "/api/telegram/webhook/",
            update,
            format="json",
            HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN="s3cret",
        )
    assert resp.status_code == 200
    patient.refresh_from_db()
    assert patient.telegram_chat_id == "777"
    # token is single-use
    assert telegram.consume_link_token(token) is None


def test_sms_timeout_does_not_block_other_deliveries(patient):
    import requests

    first, second = [
        Reminder.objects.create(
            patient=patient,
            kind="mammogram_due",
            scheduled_for=timezone.localdate() - timedelta(days=d),
        )
        for d in (1, 0)
    ]
    with mock.patch("care.tasks.send_sms", side_effect=[requests.Timeout("secret"), None]):
        assert send_due_reminders() == 1
    first.refresh_from_db()
    second.refresh_from_db()
    assert first.attempts == 1 and first.status == "pending"
    assert "secret" not in first.error
    assert second.status == "sent"
    with mock.patch("care.tasks.send_sms"):
        assert send_due_reminders() == 1
    first.refresh_from_db()
    assert first.error == "" and first.attempts == 2


def test_telegram_network_timeout_falls_back_to_sms(patient):
    import requests

    patient.telegram_chat_id = "123"
    patient.save()
    reminder = Reminder.objects.create(
        patient=patient, kind="mammogram_due", scheduled_for=timezone.localdate()
    )
    with (
        mock.patch("care.tasks.telegram.send_message", side_effect=requests.Timeout()),
        mock.patch("care.tasks.send_sms") as sms,
    ):
        assert send_due_reminders() == 1
    reminder.refresh_from_db()
    assert reminder.sent_via == "sms"
    sms.assert_called_once()
