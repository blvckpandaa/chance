"""Evaluation metrics for the suspicious / normal classifier."""

from __future__ import annotations

import numpy as np
from sklearn.metrics import roc_auc_score, roc_curve


def sensitivity_specificity(y_true, y_prob, threshold: float) -> tuple[float, float]:
    y_true = np.asarray(y_true).astype(int)
    y_pred = (np.asarray(y_prob) >= threshold).astype(int)
    tp = int(((y_pred == 1) & (y_true == 1)).sum())
    fn = int(((y_pred == 0) & (y_true == 1)).sum())
    tn = int(((y_pred == 0) & (y_true == 0)).sum())
    fp = int(((y_pred == 1) & (y_true == 0)).sum())
    sens = tp / (tp + fn) if tp + fn else float("nan")
    spec = tn / (tn + fp) if tn + fp else float("nan")
    return sens, spec


def threshold_for_sensitivity(y_true, y_prob, target: float = 0.9) -> float:
    """Highest threshold that still reaches the target sensitivity (screening favours recall)."""
    fpr, tpr, thresholds = roc_curve(y_true, y_prob)
    ok = np.where(tpr >= target)[0]
    idx = ok[0] if len(ok) else len(thresholds) - 1
    return float(min(thresholds[idx], 1.0))


def bootstrap_auc_ci(y_true, y_prob, n: int = 1000, seed: int = 0) -> tuple[float, float]:
    rng = np.random.default_rng(seed)
    y_true, y_prob = np.asarray(y_true), np.asarray(y_prob)
    aucs = []
    for _ in range(n):
        idx = rng.integers(0, len(y_true), len(y_true))
        if len(np.unique(y_true[idx])) < 2:
            continue
        aucs.append(roc_auc_score(y_true[idx], y_prob[idx]))
    return float(np.percentile(aucs, 2.5)), float(np.percentile(aucs, 97.5))


def evaluate(y_true, y_prob, threshold: float) -> dict:
    sens, spec = sensitivity_specificity(y_true, y_prob, threshold)
    lo, hi = bootstrap_auc_ci(y_true, y_prob)
    y_true = np.asarray(y_true)
    return {
        "n": int(len(y_true)),
        "n_positive": int(y_true.sum()),
        "auc": float(roc_auc_score(y_true, y_prob)),
        "auc_95ci": [lo, hi],
        "threshold": float(threshold),
        "sensitivity": sens,
        "specificity": spec,
    }
