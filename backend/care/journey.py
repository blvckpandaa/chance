"""Patient journey: stage changes and the 'dropped out of follow-up' check."""

from __future__ import annotations

from datetime import date, timedelta

from django.utils import timezone

from accounts.models import JourneyStage, PatientProfile

from .models import Appointment, Reminder

DROPOUT_AFTER = timedelta(days=30)  # no visit within this time after a follow-up referral
DROPOUT_REPEAT = timedelta(days=14)  # do not nag more often than this


def set_stage(profile: PatientProfile, stage: str) -> bool:
    if profile.journey_stage == stage:
        return False
    profile.journey_stage = stage
    profile.journey_updated_at = timezone.now()
    profile.save(update_fields=["journey_stage", "journey_updated_at", "updated_at"])
    return True


def on_report(report) -> None:
    """Move the patient along the path after a doctor's conclusion."""
    profile = report.mammogram.patient.patient_profile
    if report.birads == 6:
        set_stage(profile, JourneyStage.DIAGNOSIS)
    elif report.needs_followup:
        if profile.journey_stage == JourneyStage.SCREENING:
            set_stage(profile, JourneyStage.FOLLOWUP)
    elif profile.journey_stage == JourneyStage.FOLLOWUP:
        set_stage(profile, JourneyStage.SCREENING)  # follow-up found nothing: back to routine


def dropped_out(profile: PatientProfile, today: date) -> bool:
    if profile.journey_stage != JourneyStage.FOLLOWUP:
        return False
    since = profile.journey_updated_at
    if timezone.localdate(since) > today - DROPOUT_AFTER:
        return False
    visited = Appointment.objects.filter(
        patient=profile.user,
        starts_at__gte=since,
        status__in=[*Appointment.ACTIVE, Appointment.Status.COMPLETED],
    ).exists()
    if visited:
        return False
    recent = Reminder.objects.filter(
        patient=profile.user,
        kind=Reminder.Kind.DROPOUT,
        scheduled_for__gt=today - DROPOUT_REPEAT,
    ).exists()
    return not recent


def schedule_dropout_reminders(today: date | None = None) -> int:
    today = today or timezone.localdate()
    created = 0
    profiles = PatientProfile.objects.filter(
        journey_stage=JourneyStage.FOLLOWUP, consent_given=True
    ).select_related("user")
    for profile in profiles:
        if dropped_out(profile, today):
            Reminder.objects.create(
                patient=profile.user, kind=Reminder.Kind.DROPOUT, scheduled_for=today
            )
            created += 1
    return created
