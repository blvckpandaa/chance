"""Mammography schedule: keeps one pending 'mammogram_due' reminder per patient."""

from __future__ import annotations

from datetime import date

from django.db import transaction
from django.utils import timezone

from risk.levels import next_mammogram_due

from .models import Reminder


def last_mammogram_date(patient) -> date | None:
    dates = []
    profile = getattr(patient, "patient_profile", None)
    if profile and profile.last_mammogram_date:
        dates.append(profile.last_mammogram_date)
    studies = getattr(patient, "mammograms", None)
    if studies is not None:
        latest = studies.order_by("-study_date").values_list("study_date", flat=True).first()
        if latest:
            dates.append(latest)
    return max(dates) if dates else None


def current_due_date(patient, today: date | None = None) -> date | None:
    profile = getattr(patient, "patient_profile", None)
    assessment = patient.risk_assessments.order_by("-created_at").first()
    if not (profile and profile.birth_date and assessment):
        return None
    today = today or timezone.localdate()
    return next_mammogram_due(
        profile.birth_date, assessment.level, last_mammogram_date(patient), today
    )


@transaction.atomic
def refresh_mammogram_reminder(patient, today: date | None = None) -> Reminder | None:
    due = current_due_date(patient, today)
    pending = Reminder.objects.filter(
        patient=patient, kind=Reminder.Kind.MAMMOGRAM_DUE, status=Reminder.Status.PENDING
    )
    if due is None:
        pending.update(status=Reminder.Status.CANCELLED)
        return None
    existing = pending.first()
    if existing and existing.scheduled_for == due:
        pending.exclude(pk=existing.pk).update(status=Reminder.Status.CANCELLED)
        return existing
    pending.update(status=Reminder.Status.CANCELLED)
    return Reminder.objects.create(
        patient=patient, kind=Reminder.Kind.MAMMOGRAM_DUE, scheduled_for=due
    )
