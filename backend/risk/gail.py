"""Gail model 2 as implemented in the NCI Breast Cancer Risk Assessment Tool (BCRAT).

Constants and algorithm follow the CRAN package BCRA (R/recode.check.R, R/relative.risk.R,
R/absolute.risk.R), race = 1 (White), the only race table that fits this population best of
the available ones. The model is NOT validated for Central Asian women: treat results as an
orientation for the doctor, not as a diagnosis.

Coding of unknown answers follows BCRA: 99 = unknown, Age1st 98 = no live births.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

UNKNOWN = 99
NULLIPAROUS = 98
MIN_AGE = 35  # the model is intended for women aged 35+
MAX_AGE = 90  # projections end at age 90

# Baseline breast cancer incidence, SEER 1983-87, five-year age groups 20-24 .. 85-89.
WHITE_LAMBDA1 = (
    0.00001000, 0.00007600, 0.00026600, 0.00066100, 0.00126500, 0.00186600, 0.00221100,
    0.00272100, 0.00334800, 0.00392300, 0.00417800, 0.00443900, 0.00442100, 0.00410900,
)  # fmt: skip
# Competing (non-breast-cancer) mortality, NCHS 1985-87.
WHITE_LAMBDA2 = (
    0.00049300, 0.00053100, 0.00062500, 0.00082500, 0.00130700, 0.00218100, 0.00365500,
    0.00585200, 0.00943900, 0.01502800, 0.02383900, 0.03883200, 0.06682800, 0.14490800,
)  # fmt: skip
# Tables for the "average woman" of the same age (no risk factors), used for comparison.
WHITE_LAMBDA1_AVG = (
    0.00001220, 0.00007410, 0.00022970, 0.00056490, 0.00116450, 0.00195250, 0.00261540,
    0.00302790, 0.00367570, 0.00420290, 0.00473080, 0.00494250, 0.00479760, 0.00401060,
)  # fmt: skip
WHITE_LAMBDA2_AVG = (
    0.00044120, 0.00052540, 0.00067460, 0.00090920, 0.00125340, 0.00195700, 0.00329840,
    0.00546220, 0.00910350, 0.01418540, 0.02259350, 0.03611460, 0.06136260, 0.14206630,
)  # fmt: skip
WHITE_ONE_MINUS_AR = (0.5788413, 0.5788413)  # (age < 50, age >= 50)
# Coefficients for NB, AM, AF, NR, NB x (age >= 50), AF x NR.
WHITE_BETA = (
    0.5292641686, 0.0940103059, 0.2186262218, 0.9583027845, -0.2880424830, -0.1908113865,
)  # fmt: skip


class GailInputError(ValueError):
    pass


@dataclass(frozen=True)
class GailInput:
    """Answers in BCRA coding. Ages are in whole or fractional years."""

    age: float  # T1, current age
    age_menarche: int = UNKNOWN  # AgeMen
    age_first_birth: int = UNKNOWN  # Age1st (98 = no births)
    n_relatives: int = UNKNOWN  # N_Rels: first-degree relatives with breast cancer
    n_biopsies: int = UNKNOWN  # N_Biop
    hyperplasia: int = UNKNOWN  # HypPlas: 0 no, 1 yes, 99 unknown / not applicable


@dataclass(frozen=True)
class Categories:
    nb: int
    am: int
    af: int
    nr: int
    r_hyp: float


def _expand(groups: tuple[float, ...]) -> list[float]:
    """Five-year groups to one value per single year of age 20..89."""
    return [v for v in groups for _ in range(5)]


LAMBDA1 = _expand(WHITE_LAMBDA1)
LAMBDA2 = _expand(WHITE_LAMBDA2)
LAMBDA1_AVG = _expand(WHITE_LAMBDA1_AVG)
LAMBDA2_AVG = _expand(WHITE_LAMBDA2_AVG)


def recode(inp: GailInput) -> Categories:
    t1 = inp.age
    if t1 < 20 or t1 >= MAX_AGE:
        raise GailInputError("age must be in [20, 90)")

    # Biopsies and hyperplasia (BCRA error A / B).
    if inp.n_biopsies in (0, UNKNOWN):
        if inp.hyperplasia != UNKNOWN:
            raise GailInputError("hyperplasia must be unknown when there were no biopsies")
        nb, r_hyp = 0, 1.0
    elif 1 <= inp.n_biopsies < UNKNOWN:
        nb = 1 if inp.n_biopsies == 1 else 2
        r_hyp = {0: 0.93, 1: 1.82, UNKNOWN: 1.0}.get(inp.hyperplasia)
        if r_hyp is None:
            raise GailInputError("hyperplasia must be 0, 1 or 99")
    else:
        raise GailInputError("invalid number of biopsies")

    m = inp.age_menarche
    if m == UNKNOWN or 14 <= m <= t1:
        am = 0
    elif m in (12, 13):
        am = 1
    elif 0 < m < 12:
        am = 2
    else:
        raise GailInputError("age at menarche must not exceed current age")

    f = inp.age_first_birth
    if f not in (UNKNOWN, NULLIPAROUS):
        if m != UNKNOWN and f < m:
            raise GailInputError("first birth cannot precede menarche")
        if f > t1:
            raise GailInputError("first birth cannot be after current age")
    if f < 20 or f == UNKNOWN:
        af = 0
    elif f < 25:
        af = 1
    elif f < 30 or f == NULLIPAROUS:
        af = 2
    else:
        af = 3

    r = inp.n_relatives
    if r in (0, UNKNOWN):
        nr = 0
    elif r == 1:
        nr = 1
    elif 2 <= r < UNKNOWN:
        nr = 2
    else:
        raise GailInputError("invalid number of relatives")

    return Categories(nb=nb, am=am, af=af, nr=nr, r_hyp=r_hyp)


def relative_risks(c: Categories) -> tuple[float, float]:
    """(RR for ages < 50, RR for ages >= 50)."""
    b = WHITE_BETA
    lp1 = c.nb * b[0] + c.am * b[1] + c.af * b[2] + c.nr * b[3] + c.af * c.nr * b[5]
    lp1 += math.log(c.r_hyp)
    lp2 = lp1 + c.nb * b[4]
    return math.exp(lp1), math.exp(lp2)


def _intervals(t1: float, t2: float):
    """Yield (single-year index, length) covering [t1, t2), like BCRA absolute.risk."""
    start = math.floor(t1)
    n = math.ceil(t2) - start
    for k in range(n):
        if n == 1:
            length = t2 - t1
        elif k == 0:
            length = 1 - (t1 - start)
        elif k == n - 1:
            frac = t2 - math.floor(t2)
            length = frac if frac > 0 else 1.0
        else:
            length = 1.0
        yield start - 20 + k, length


def _absolute(t1, t2, ar_rr, lam1, lam2) -> float:
    cum = 0.0
    total = 0.0
    for j, length in _intervals(t1, t2):
        h1 = ar_rr[j] * lam1[j]
        lam = h1 + lam2[j]
        total += (h1 / lam) * math.exp(-cum) * (1 - math.exp(-lam * length))
        cum += lam * length
    return total


def absolute_risk(inp: GailInput, t2: float) -> float:
    """Probability (0..1) of invasive breast cancer between inp.age and t2."""
    if not (inp.age < t2 <= MAX_AGE):
        raise GailInputError("projection age must be in (age, 90]")
    rr1, rr2 = relative_risks(recode(inp))
    ar_rr = [WHITE_ONE_MINUS_AR[0] * rr1] * 30 + [WHITE_ONE_MINUS_AR[1] * rr2] * 40
    return _absolute(inp.age, t2, ar_rr, LAMBDA1, LAMBDA2)


def average_risk(age: float, t2: float) -> float:
    """Risk of an average woman of the same age (BCRA Avg_White = 1)."""
    return _absolute(age, t2, [1.0] * 70, LAMBDA1_AVG, LAMBDA2_AVG)


@dataclass(frozen=True)
class GailResult:
    five_year: float  # percent
    lifetime: float  # percent, to age 90
    avg_five_year: float
    avg_lifetime: float


def calculate(inp: GailInput) -> GailResult:
    t5 = min(inp.age + 5, MAX_AGE)
    return GailResult(
        five_year=100 * absolute_risk(inp, t5),
        lifetime=100 * absolute_risk(inp, MAX_AGE),
        avg_five_year=100 * average_risk(inp.age, t5),
        avg_lifetime=100 * average_risk(inp.age, MAX_AGE),
    )
