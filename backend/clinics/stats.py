"""Clinic statistics: examinations, high-risk share, follow-up completion."""

from __future__ import annotations

from collections import Counter
from datetime import date, datetime, time

from django.db.models import Count, OuterRef, Subquery
from django.utils import timezone

from accounts.models import PatientProfile
from care.models import Appointment
from risk.models import RiskAssessment
from screening.models import DoctorReport, Mammogram


def _bounds(start: date, end: date):
    tz = timezone.get_current_timezone()
    return datetime.combine(start, time.min, tz), datetime.combine(end, time.max, tz)


def clinic_stats(clinic_id: int | None, start: date, end: date) -> dict:
    """clinic_id None = all clinics (superadmin)."""
    t0, t1 = _bounds(start, end)

    mammos = Mammogram.objects.filter(study_date__range=(start, end))
    patients = PatientProfile.objects.all()
    reports = DoctorReport.objects.filter(created_at__range=(t0, t1))
    if clinic_id:
        mammos = mammos.filter(clinic_id=clinic_id)
        patients = patients.filter(clinic_id=clinic_id)
        reports = reports.filter(mammogram__clinic_id=clinic_id)

    # Latest risk level of each patient who did an assessment in the period.
    latest = RiskAssessment.objects.filter(patient=OuterRef("user_id")).order_by("-created_at")
    assessed = (
        patients.filter(user__risk_assessments__created_at__range=(t0, t1))
        .distinct()
        .annotate(level=Subquery(latest.values("level")[:1]))
    )
    # values_list on a distinct queryset would collapse equal levels: keep the pk.
    levels = Counter(level for _pk, level in assessed.values_list("pk", "level"))
    n_assessed = sum(levels.values())

    # Follow-up: referred in the period, completed = a later report or a completed visit.
    referred = {}
    for r in reports.filter(needs_followup=True).select_related("mammogram"):
        pid = r.mammogram.patient_id
        referred[pid] = min(referred.get(pid, r.created_at), r.created_at)
    completed = 0
    for pid, since in referred.items():
        later_report = DoctorReport.objects.filter(
            mammogram__patient_id=pid, created_at__gt=since
        ).exists()
        visit = Appointment.objects.filter(
            patient_id=pid, status=Appointment.Status.COMPLETED, starts_at__gt=since
        ).exists()
        completed += later_report or visit

    birads = dict(reports.values_list("birads").annotate(n=Count("pk")))
    agreement = reports.exclude(agrees_with_ai=None)
    n_agree = agreement.filter(agrees_with_ai=True).count()

    def share(part, whole):
        return round(100 * part / whole, 1) if whole else None

    return {
        "period": {"from": start, "to": end},
        "examinations": mammos.count(),
        "patients_examined": mammos.values("patient").distinct().count(),
        "patients_total": patients.count(),
        "risk_assessed": n_assessed,
        "risk_levels": {k: levels.get(k, 0) for k in ("low", "medium", "high", "refer")},
        "high_risk_share": share(levels.get("high", 0), n_assessed),
        "followup_referred": len(referred),
        "followup_completed": completed,
        "followup_completed_share": share(completed, len(referred)),
        "reports": reports.count(),
        "birads": {str(k): v for k, v in sorted(birads.items())},
        "ai_agreement_share": share(n_agree, agreement.count()),
    }
