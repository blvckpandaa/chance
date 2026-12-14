import csv
import math
from pathlib import Path

import pytest

from risk import gail
from risk.gail import NULLIPAROUS, UNKNOWN, GailInput, GailInputError

REFERENCE_CSV = Path(__file__).with_name("bcrat_reference.csv")


def test_recode_matches_bcra_table():
    c = gail.recode(GailInput(age=40))  # all unknown
    assert (c.nb, c.am, c.af, c.nr, c.r_hyp) == (0, 0, 0, 0, 1.0)

    c = gail.recode(GailInput(age=40, age_menarche=13, age_first_birth=NULLIPAROUS))
    assert (c.am, c.af) == (1, 2)
    assert gail.recode(GailInput(age=40, age_menarche=11)).am == 2
    assert gail.recode(GailInput(age=40, age_menarche=14)).am == 0
    for afb, cat in [(19, 0), (20, 1), (24, 1), (25, 2), (29, 2), (30, 3), (38, 3)]:
        assert gail.recode(GailInput(age=40, age_first_birth=afb)).af == cat
    for rels, cat in [(0, 0), (1, 1), (2, 2), (5, 2), (UNKNOWN, 0)]:
        assert gail.recode(GailInput(age=40, n_relatives=rels)).nr == cat


@pytest.mark.parametrize(
    ("biopsies", "hyp", "nb", "r_hyp"),
    [(1, 0, 1, 0.93), (1, 1, 1, 1.82), (3, 1, 2, 1.82), (2, UNKNOWN, 2, 1.0), (0, UNKNOWN, 0, 1.0)],
)
def test_biopsy_and_hyperplasia(biopsies, hyp, nb, r_hyp):
    c = gail.recode(GailInput(age=50, n_biopsies=biopsies, hyperplasia=hyp))
    assert (c.nb, c.r_hyp) == (nb, r_hyp)


@pytest.mark.parametrize(
    "inp",
    [
        GailInput(age=34.0 - 15),  # under 20
        GailInput(age=90),
        GailInput(age=40, n_biopsies=0, hyperplasia=1),  # BCRA error A
        GailInput(age=40, age_menarche=45),
        GailInput(age=40, age_menarche=14, age_first_birth=12),
        GailInput(age=40, age_first_birth=41),
    ],
)
def test_invalid_inputs(inp):
    with pytest.raises(GailInputError):
        gail.recode(inp)


def test_relative_risk_formula():
    assert gail.relative_risks(gail.recode(GailInput(age=40))) == (1.0, 1.0)
    c = gail.Categories(nb=1, am=1, af=2, nr=1, r_hyp=1.82)
    b = gail.WHITE_BETA
    lp1 = b[0] + b[1] + 2 * b[2] + b[3] + 2 * b[5] + math.log(1.82)
    rr1, rr2 = gail.relative_risks(c)
    assert rr1 == pytest.approx(math.exp(lp1))
    assert rr2 == pytest.approx(math.exp(lp1 + b[4]))


def test_single_year_matches_closed_form():
    # One interval at age 40: P = h1/(h1+h2) * (1 - exp(-(h1+h2))).
    h1 = gail.WHITE_ONE_MINUS_AR[0] * gail.WHITE_LAMBDA1[4]
    h2 = gail.WHITE_LAMBDA2[4]
    expected = h1 / (h1 + h2) * (1 - math.exp(-(h1 + h2)))
    assert gail.absolute_risk(GailInput(age=40), 41) == pytest.approx(expected, rel=1e-12)


def test_intervals_cover_fractional_span():
    spans = list(gail._intervals(40.3, 45.6))
    assert sum(length for _, length in spans) == pytest.approx(5.3)
    assert spans[0] == (20, pytest.approx(0.7))
    assert list(gail._intervals(40.2, 40.7)) == [(20, pytest.approx(0.5))]


def test_risk_grows_with_risk_factors():
    base = GailInput(age=45, age_menarche=14, age_first_birth=22, n_relatives=0, n_biopsies=0)
    more = GailInput(age=45, age_menarche=11, age_first_birth=NULLIPAROUS, n_relatives=2,
                     n_biopsies=2, hyperplasia=1)  # fmt: skip
    r0, r1 = gail.calculate(base), gail.calculate(more)
    assert r1.five_year > 3 * r0.five_year
    assert r1.lifetime > r1.five_year
    assert 0 < r0.five_year < 100 and 0 < r1.lifetime < 100


def test_hyperplasia_yes_increases_risk():
    no = gail.calculate(GailInput(age=50, n_biopsies=1, hyperplasia=0)).five_year
    yes = gail.calculate(GailInput(age=50, n_biopsies=1, hyperplasia=1)).five_year
    assert yes / no == pytest.approx(1.82 / 0.93, rel=0.02)


def test_five_year_window_capped_at_90():
    r = gail.calculate(GailInput(age=87))
    assert r.five_year == pytest.approx(r.lifetime)


def _reference_rows():
    with REFERENCE_CSV.open(encoding="utf-8") as f:
        rows = [r for r in csv.DictReader(f) if not r["case"].startswith("#")]
    return [r for r in rows if r["expected_5yr"] and r["expected_lifetime"]]


REFERENCE = _reference_rows()


@pytest.mark.skipif(
    not REFERENCE,
    reason="NCI BCRAT reference values not filled yet (see bcrat_reference.csv and "
    "scripts/bcrat_reference.R)",
)
@pytest.mark.parametrize("row", REFERENCE, ids=[r["case"] for r in REFERENCE])
def test_matches_nci_bcrat_reference(row):
    inp = GailInput(
        age=float(row["T1"]),
        age_menarche=int(row["AgeMen"]),
        age_first_birth=int(row["Age1st"]),
        n_relatives=int(row["N_Rels"]),
        n_biopsies=int(row["N_Biop"]),
        hyperplasia=int(row["HypPlas"]),
    )
    result = gail.calculate(inp)
    # NCI prints risks rounded to 0.1 percentage point, so the exact value must lie within
    # half a step of the printed one (compare unrounded: Python's round() is half-to-even).
    assert abs(result.five_year - float(row["expected_5yr"])) <= 0.05 + 1e-9
    assert abs(result.lifetime - float(row["expected_lifetime"])) <= 0.05 + 1e-9
