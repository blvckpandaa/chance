"""Risk level and screening recommendation rules. One place so the medical team can tune them."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

# NCI: 5-year risk >= 1.67% is "elevated"; lifetime >= 20% is a common high-risk cut-off.
HIGH_FIVE_YEAR = 1.67
HIGH_LIFETIME = 20.0
# Intermediate: lifetime 15-20% or clearly above the average woman of the same age.
MEDIUM_LIFETIME = 15.0
MEDIUM_VS_AVERAGE = 1.2

LOW, MEDIUM, HIGH, REFER = "low", "medium", "high", "refer"


def risk_level(five_year: float, lifetime: float, avg_five_year: float) -> str:
    if five_year >= HIGH_FIVE_YEAR or lifetime >= HIGH_LIFETIME:
        return HIGH
    if lifetime >= MEDIUM_LIFETIME or five_year >= MEDIUM_VS_AVERAGE * avg_five_year:
        return MEDIUM
    return LOW


@dataclass(frozen=True)
class Recommendation:
    code: str  # key for the UI text
    interval_months: int | None  # None: decided by the doctor


def recommendation(age: int, level: str) -> Recommendation:
    if level == REFER:
        return Recommendation("see_doctor", None)
    if age >= 75:
        return Recommendation("discuss_with_doctor", None)
    if level == HIGH:
        return Recommendation("annual_and_doctor", 12)
    if age < 40:
        return Recommendation("start_at_40", None)
    if level == MEDIUM:
        return Recommendation("annual", 12)
    return Recommendation("biennial", 24)


def age_on(birth_date: date, day: date) -> int:
    return day.year - birth_date.year - ((day.month, day.day) < (birth_date.month, birth_date.day))


def add_months(day: date, months: int) -> date:
    y, m = divmod(day.month - 1 + months, 12)
    year, month = day.year + y, m + 1
    for d in (day.day, 30, 29, 28):
        try:
            return date(year, month, d)
        except ValueError:
            continue
    raise AssertionError("unreachable")


def next_mammogram_due(
    birth_date: date, level: str, last_mammogram: date | None, today: date
) -> date | None:
    """Date of the next recommended mammogram, or None when a doctor must decide."""
    rec = recommendation(age_on(birth_date, today), level)
    if rec.code == "start_at_40":
        return add_months(birth_date, 40 * 12)
    if rec.interval_months is None:
        return None
    if last_mammogram is None:
        return today
    return max(today, add_months(last_mammogram, rec.interval_months))
