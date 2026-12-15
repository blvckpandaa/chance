"""Patient journey: stage changes and the 'dropped out of follow-up' check."""

from __future__ import annotations

from datetime import date, timedelta

from django.utils import timezone

from accounts.models import JourneyStage, PatientProfile
from screening.followups import current_study
from screening.models import DoctorReport

from .models import Appointment, Reminder

DROPOUT_AFTER = timedelta(days=30)  # no visit within this time after a follow-up referral
DROPOUT_REPEAT = timedelta(days=14)  # do not nag more often than this


def set_stage(profile: PatientProfile, stage: str) -> bool:
    if profile.journey_stage == stage:
        return False
    if profile.journey_stage == JourneyStage.FOLLOWUP:
        Reminder.objects.filter(
            patient_id=profile.user_id, kind=Reminder.Kind.DROPOUT, status=Reminder.Status.PENDING
        ).update(status=Reminder.Status.CANCELLED)
    profile.journey_stage = stage
    profile.journey_updated_at = timezone.now()
    profile.save(update_fields=["journey_stage", "journey_updated_at", "updated_at"])
    return True


def decide_stage(profile: PatientProfile, stage: str) -> None:
    study = current_study(profile.user_id, profile.clinic_id)
    if study:
        DoctorReport.objects.filter(mammogram_id=study.mammogram_id).update(
            stage_decision=stage, stage_decided_at=timezone.now()
        )
    set_stage(profile, stage)


def on_report(report: DoctorReport) -> None:
    image = report.mammogram
    profile = PatientProfile.objects.get(user_id=image.patient_id)
    if profile.clinic_id != image.clinic_id:
        return
    study = current_study(image.patient_id, image.clinic_id)
    if not study or study.day != image.study_date:
        return
    # A routine follow-up result must not silently undo ongoing treatment.
    if study.stage == JourneyStage.SCREENING and profile.journey_stage in (
        JourneyStage.DIAGNOSIS,
        JourneyStage.TREATMENT,
    ):
        return
    set_stage(profile, study.stage)


def needs_reminder(profile: PatientProfile, today: date) -> bool:
    if profile.journey_stage != JourneyStage.FOLLOWUP:
        return False
    since = profile.journey_updated_at
    if timezone.localdate(since) > today - DROPOUT_AFTER:
        return False
    study = current_study(profile.user_id, profile.clinic_id)
    if study and not study.open:
        return False
    booked = Appointment.objects.filter(
        patient_id=profile.user_id,
        clinic_id=profile.clinic_id,
        starts_at__date__gte=today,
        starts_at__gt=timezone.now(),
        status__in=Appointment.ACTIVE,
        doctor__is_active=True,
        clinic__is_active=True,
    )
    if study:
        booked = booked.filter(followup__study_date=study.day)
    return not booked.exists()


def dropped_out(profile: PatientProfile, today: date) -> bool:
    if not needs_reminder(profile, today):
        return False
    recent = Reminder.objects.filter(
        patient=profile.user,
        kind=Reminder.Kind.DROPOUT,
        scheduled_for__gt=today - DROPOUT_REPEAT,
        status__in=(Reminder.Status.PENDING, Reminder.Status.SENT),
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
