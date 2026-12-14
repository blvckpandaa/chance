import pytest

from app.metrics import evaluate, sensitivity_specificity, threshold_for_sensitivity


def test_sensitivity_specificity():
    y = [1, 1, 1, 1, 0, 0, 0, 0]
    p = [0.9, 0.8, 0.4, 0.7, 0.1, 0.6, 0.2, 0.3]
    sens, spec = sensitivity_specificity(y, p, 0.5)
    assert sens == pytest.approx(3 / 4)
    assert spec == pytest.approx(3 / 4)


def test_threshold_reaches_target_sensitivity():
    y = [1, 1, 1, 1, 0, 0, 0, 0]
    p = [0.9, 0.8, 0.4, 0.7, 0.1, 0.6, 0.2, 0.3]
    t = threshold_for_sensitivity(y, p, 1.0)
    assert sensitivity_specificity(y, p, t)[0] == 1.0
    assert t == pytest.approx(0.4)


def test_evaluate_report_fields():
    y = [0, 0, 1, 1] * 10
    p = [0.1, 0.4, 0.35, 0.8] * 10
    m = evaluate(y, p, 0.3)
    assert m["auc"] == pytest.approx(0.75)
    assert m["n"] == 40 and m["n_positive"] == 20
    assert m["auc_95ci"][0] <= m["auc"] <= m["auc_95ci"][1]
