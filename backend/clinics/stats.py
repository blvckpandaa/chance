"""Clinic statistics: examinations, high-risk share, follow-up completion."""

from __future__ import annotations

from collections import Counter
from datetime import date, datetime, time

from django.db.models import Count, OuterRef, Subquery
from django.utils import timezone

from accounts.models import PatientProfile
from risk.models import RiskAssessment
from screening.followups import followup_counts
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
    latest = RiskAssessment.objects.filter(
        patient=OuterRef("user_id"), created_at__lte=t1
    ).order_by("-created_at", "-pk")
    assessed = (
        patients.filter(user__risk_assessments__created_at__range=(t0, t1))
        .distinct()
        .annotate(level=Subquery(latest.values("level")[:1]))
    )
    # values_list on a distinct queryset would collapse equal levels: keep the pk.
    levels = Counter(level for _pk, level in assessed.values_list("pk", "level"))
    n_assessed = sum(levels.values())

    referred, completed = followup_counts(clinic_id, t0, t1)

    birads = dict(reports.values_list("birads").annotate(n=Count("pk")))
    agreement = reports.exclude(agrees_with_ai=None)
    n_agree = agreement.filter(agrees_with_ai=True).count()

    def share(part, whole):
        return round(100 * part / whole, 1) if whole else None

    return {
        "period": {"from": start, "to": end},
        "examinations": mammos.order_by()
        .values("patient_id", "clinic_id", "study_date")
        .distinct()
        .count(),
        "patients_examined": mammos.order_by().values("patient").distinct().count(),
        "patients_total": patients.count(),
        "risk_assessed": n_assessed,
        "risk_levels": {k: levels.get(k, 0) for k in ("low", "medium", "high", "refer")},
        "high_risk_share": share(levels.get("high", 0), n_assessed),
        "followup_referred": referred,
        "followup_completed": completed,
        "followup_completed_share": share(completed, referred),
        "reports": reports.count(),
        "birads": {str(k): v for k, v in sorted(birads.items())},
        "ai_agreement_share": share(n_agree, agreement.count()),
    }
