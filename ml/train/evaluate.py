"""Metrics on the held-out test split -> reports/metrics.json and reports/metrics.md.

python -m train.evaluate --index data/index.csv --checkpoint checkpoints/model.pt
"""

from __future__ import annotations

import argparse
import json
from datetime import UTC, datetime
from pathlib import Path

import torch
from torch.utils.data import DataLoader

from app.metrics import evaluate
from app.model import build_model
from train.train import MammoDataset, predict, read_index


def write_report(metrics: dict, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    t = metrics["test"]
    lines = [
        "# Отчёт о качестве модели",
        "",
        f"- Модель: `{metrics['model_version']}`",
        f"- Дата: {metrics['created_at']}",
        f"- Отложенная выборка: {t['n']} снимков, из них подозрительных {t['n_positive']}",
        "",
        "| Метрика | Значение |",
        "|---|---|",
        f"| AUC | {t['auc']:.3f} (95% ДИ {t['auc_95ci'][0]:.3f}–{t['auc_95ci'][1]:.3f}) |",
        f"| Чувствительность | {t['sensitivity']:.3f} |",
        f"| Специфичность | {t['specificity']:.3f} |",
        f"| Порог | {t['threshold']:.3f} (выбран на валидации) |",
        "",
        "Данные открытых датасетов собраны не в Узбекистане. До клинической валидации на",
        "местных снимках показывайте результат только как подсказку врачу.",
    ]
    (out_dir / "metrics.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--index", type=Path, required=True)
    ap.add_argument("--checkpoint", type=Path, required=True)
    ap.add_argument("--reports", type=Path, default=Path("reports"))
    ap.add_argument("--cache", type=Path, default=Path("data/cache"))
    args = ap.parse_args(argv)

    state = torch.load(args.checkpoint, map_location="cpu", weights_only=False)
    model = build_model(state["arch"])
    model.load_state_dict(state["model"])
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model.to(device)
    rows = read_index(args.index, "test")
    dl = DataLoader(MammoDataset(rows, state["image_size"], False, args.cache), batch_size=16)
    y, p = predict(model, dl, device)
    metrics = {
        "model_version": state.get("version"),
        "created_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "validation": state.get("val_metrics"),
        "test": evaluate(y, p, state["threshold"]),
    }
    write_report(metrics, args.reports)
    print(json.dumps(metrics["test"], indent=2))


if __name__ == "__main__":
    main()
