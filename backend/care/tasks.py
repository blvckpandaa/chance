from __future__ import annotations

import logging
from datetime import date

from celery import shared_task
from django.conf import settings
from django.utils import timezone

from accounts.sms import SmsError, send_sms

from . import telegram
from .messages import render
from .models import Reminder

logger = logging.getLogger(__name__)
MAX_ATTEMPTS = 3


def deliver(reminder: Reminder) -> str:
    """Send one reminder. Returns the channel used. Raises on failure."""
    user = reminder.patient
    text = render(reminder.kind, user.language, url=settings.SITE_URL, **reminder.payload)
    use_telegram = reminder.channel == Reminder.Channel.TELEGRAM or (
        reminder.channel == Reminder.Channel.AUTO and user.telegram_chat_id
    )
    if use_telegram and user.telegram_chat_id:
        try:
            telegram.send_message(user.telegram_chat_id, text)
            return "telegram"
        except telegram.TelegramError:
            if reminder.channel == Reminder.Channel.TELEGRAM:
                raise
            logger.warning("Telegram failed for reminder %s, falling back to SMS", reminder.pk)
    send_sms(user.phone, text)
    return "sms"


@shared_task
def check_dropouts(today: str | None = None) -> int:
    from .journey import schedule_dropout_reminders

    return schedule_dropout_reminders(date.fromisoformat(today) if today else None)


@shared_task
def send_due_reminders(today: str | None = None) -> int:
    """Daily: send every pending reminder whose day has come. Returns the number sent."""
    day = date.fromisoformat(today) if today else timezone.localdate()
    sent = 0
    due = Reminder.objects.select_related("patient", "patient__patient_profile").filter(
        status=Reminder.Status.PENDING, scheduled_for__lte=day
    )
    for reminder in due:
        profile = getattr(reminder.patient, "patient_profile", None)
        if not reminder.patient.is_active or not (profile and profile.consent_given):
            reminder.status = Reminder.Status.CANCELLED
            reminder.error = "no consent or inactive user"
            reminder.save(update_fields=["status", "error"])
            continue
        reminder.attempts += 1
        try:
            reminder.sent_via = deliver(reminder)
        except (SmsError, telegram.TelegramError) as exc:
            reminder.error = str(exc)[:300]
            if reminder.attempts >= MAX_ATTEMPTS:
                reminder.status = Reminder.Status.FAILED
            reminder.save(update_fields=["attempts", "error", "status"])
            continue
        reminder.status = Reminder.Status.SENT
        reminder.sent_at = timezone.now()
        reminder.save(update_fields=["attempts", "sent_via", "status", "sent_at"])
        sent += 1
    return sent
