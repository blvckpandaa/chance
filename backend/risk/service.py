from __future__ import annotations

from datetime import date

from . import gail
from .levels import REFER, age_on, recommendation, risk_level
from .models import RiskAssessment


def to_gail_input(age: int, a: dict) -> gail.GailInput:
    """Questionnaire answers (None = "don't know") to BCRA coding."""

    def code(value):
        return gail.UNKNOWN if value is None else value

    first_birth = a["first_birth"]
    if first_birth == "none":
        age1st = gail.NULLIPAROUS
    elif first_birth == "unknown":
        age1st = gail.UNKNOWN
    else:
        age1st = a["age_first_birth"]

    biopsies = code(a["biopsies"])
    if biopsies in (0, gail.UNKNOWN):
        hyp = gail.UNKNOWN
    else:
        hyp = {"yes": 1, "no": 0, "unknown": gail.UNKNOWN}[a.get("hyperplasia") or "unknown"]

    return gail.GailInput(
        age=age,
        age_menarche=code(a["age_menarche"]),
        age_first_birth=age1st,
        n_relatives=code(a["relatives"]),
        n_biopsies=biopsies,
        hyperplasia=hyp,
    )


def refer_reason(age: int, a: dict) -> str:
    if a["had_breast_cancer"]:
        return RiskAssessment.ReferReason.HISTORY
    if a["brca"] == "yes":
        return RiskAssessment.ReferReason.BRCA
    if age < gail.MIN_AGE:
        return RiskAssessment.ReferReason.UNDER_35
    if age >= gail.MAX_AGE:
        return RiskAssessment.ReferReason.OVER_90
    return ""


def assess(patient, birth_date: date, today: date, answers: dict) -> RiskAssessment:
    age = age_on(birth_date, today)
    reason = refer_reason(age, answers)
    obj = RiskAssessment(patient=patient, age=age, answers=answers, refer_reason=reason)
    if reason:
        obj.level = REFER
    else:
        res = gail.calculate(to_gail_input(age, answers))
        obj.five_year_risk = round(res.five_year, 2)
        obj.lifetime_risk = round(res.lifetime, 1)
        obj.avg_five_year_risk = round(res.avg_five_year, 2)
        obj.avg_lifetime_risk = round(res.avg_lifetime, 1)
        obj.level = risk_level(res.five_year, res.lifetime, res.avg_five_year)
    rec = recommendation(age, obj.level)
    obj.recommendation, obj.interval_months = rec.code, rec.interval_months
    obj.save()
    return obj
