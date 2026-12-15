"""Shared interpretation of a study for patients, staff, reminders and statistics."""

from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date, datetime
from itertools import groupby
from operator import itemgetter

from accounts.models import JourneyStage

from .models import DoctorReport, Mammogram


@dataclass(frozen=True)
class Study:
    patient_id: int
    clinic_id: int
    day: date
    mammogram_id: int
    birads: int
    reported_at: datetime
    stage: str
    referrals: tuple[datetime, ...]

    @property
    def open(self):
        return self.stage == JourneyStage.FOLLOWUP


def studies(*, patient_id=None, clinic_id=None, until=None) -> Iterator[Study]:
    """One clinical outcome per patient, clinic and study date, oldest first.

    Keep an open referral while any projection needs follow-up. A negative
    study may supersede it only after all of that day's images are reported.
    A doctor's explicit stage selection takes precedence within the study.
    """
    images = Mammogram.objects.all()
    if patient_id is not None:
        images = images.filter(patient_id=patient_id)
    if clinic_id is not None:
        images = images.filter(clinic_id=clinic_id)
    if until is not None:
        images = images.filter(created_at__lte=until)
    group = ("patient_id", "clinic_id", "study_date")
    rows = images.order_by(*group, "pk").values(
        *group,
        "pk",
        "report__birads",
        "report__created_at",
        "report__needs_followup",
        "report__stage_decision",
        "report__stage_decided_at",
    )
    for (pid, cid, day), batch in groupby(rows.iterator(), key=itemgetter(*group)):
        copies = list(batch)
        reports = [
            r
            for r in copies
            if r["report__created_at"] and (until is None or r["report__created_at"] <= until)
        ]
        if not reports:
            continue
        referrals = [r for r in reports if r["report__needs_followup"]]
        choices = [
            r
            for r in reports
            if r["report__stage_decided_at"]
            and (until is None or r["report__stage_decided_at"] <= until)
        ]
        if not (choices or referrals) and len(reports) < len(copies):
            continue
        timestamps = [r["report__created_at"] for r in referrals]
        if choices:
            representative = max(choices, key=itemgetter("report__stage_decided_at"))
            stage = representative["report__stage_decision"]
            if stage == JourneyStage.FOLLOWUP:
                timestamps.append(representative["report__stage_decided_at"])
        else:
            representative = max(referrals or reports, key=itemgetter("report__birads"))
            if referrals:
                stage = JourneyStage.FOLLOWUP
            elif representative["report__birads"] == DoctorReport.BiRads.PROVEN:
                stage = JourneyStage.DIAGNOSIS
            else:
                stage = JourneyStage.SCREENING
        yield Study(
            pid,
            cid,
            day,
            representative["pk"],
            representative["report__birads"],
            min(timestamps, default=representative["report__created_at"]),
            stage,
            tuple(timestamps),
        )


def current_studies(*, patient_id=None, clinic_id=None):
    return {
        (study.patient_id, study.clinic_id): study
        for study in studies(patient_id=patient_id, clinic_id=clinic_id)
    }


def current_study(patient_id, clinic_id):
    if not clinic_id:
        return None
    return current_studies(patient_id=patient_id, clinic_id=clinic_id).get((patient_id, clinic_id))


def followup_counts(clinic_id, start, end):
    """Count each referred patient once. A different clinic cannot close the referral."""
    referred, unresolved = set(), set()
    for study in studies(clinic_id=clinic_id, until=end):
        key = study.patient_id, study.clinic_id
        if any(start <= t <= end for t in study.referrals):
            referred.add(study.patient_id)
            unresolved.add(key)
        if not study.open:
            unresolved.discard(key)
    return len(referred), len(referred - {pid for pid, _ in unresolved})
