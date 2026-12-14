"""Fine-tune ResNet on the index CSV from train.prepare. Long-running: needs a GPU.

  python -m train.train --index data/index.csv --out checkpoints/model.pt --epochs 20 --pretrained
  python -m train.evaluate --index data/index.csv --checkpoint checkpoints/model.pt

Threshold is chosen on the validation split for 90% sensitivity and saved in the checkpoint.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import random
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler

from app.metrics import evaluate, threshold_for_sensitivity
from app.model import build_model, to_tensor
from app.preprocess import preprocess


def read_index(path: Path, split: str) -> list[dict]:
    with path.open(encoding="utf-8") as f:
        return [r for r in csv.DictReader(f) if r["split"] == split]


class MammoDataset(Dataset):
    def __init__(self, rows, size: int, augment: bool = False, cache_dir: Path | None = None):
        self.rows, self.size, self.augment, self.cache_dir = rows, size, augment, cache_dir

    def __len__(self):
        return len(self.rows)

    def _image(self, path: str) -> np.ndarray:
        if self.cache_dir:
            key = hashlib.sha1(path.encode()).hexdigest()
            cached = self.cache_dir / f"{key}_{self.size}.npy"
            if cached.exists():
                return np.load(cached)
        img, _ = preprocess(Path(path).read_bytes(), self.size)
        if self.cache_dir:
            self.cache_dir.mkdir(parents=True, exist_ok=True)
            np.save(cached, img)
        return img

    def __getitem__(self, i):
        r = self.rows[i]
        img = self._image(r["path"])
        if self.augment:
            if random.random() < 0.5:
                img = img[::-1].copy()  # vertical flip; horizontal is fixed by orient_left
            img = np.clip(img * random.uniform(0.9, 1.1) + random.uniform(-0.05, 0.05), 0, 1)
        return to_tensor(img.astype(np.float32))[0], torch.tensor(float(r["label"]))


@torch.no_grad()
def predict(model, loader, device) -> tuple[np.ndarray, np.ndarray]:
    model.eval()
    probs, labels = [], []
    for x, y in loader:
        probs.append(torch.sigmoid(model(x.to(device))[:, 0]).cpu().numpy())
        labels.append(y.numpy())
    return np.concatenate(labels), np.concatenate(probs)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--index", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=Path("checkpoints/model.pt"))
    ap.add_argument("--arch", default="resnet50", choices=["resnet18", "resnet50"])
    ap.add_argument("--pretrained", action="store_true", help="download ImageNet weights")
    ap.add_argument("--size", type=int, default=512)
    ap.add_argument("--epochs", type=int, default=20)
    ap.add_argument("--batch", type=int, default=16)
    ap.add_argument("--lr", type=float, default=1e-4)
    ap.add_argument("--target-sensitivity", type=float, default=0.9)
    ap.add_argument("--cache", type=Path, default=Path("data/cache"))
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args(argv)

    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    device = "cuda" if torch.cuda.is_available() else "cpu"

    train_rows, val_rows = read_index(args.index, "train"), read_index(args.index, "val")
    labels = np.array([int(r["label"]) for r in train_rows])
    weights = np.where(labels == 1, 0.5 / max(labels.sum(), 1), 0.5 / max((1 - labels).sum(), 1))
    sampler = WeightedRandomSampler(torch.tensor(weights), num_samples=len(train_rows))
    train_dl = DataLoader(MammoDataset(train_rows, args.size, True, args.cache),
                          batch_size=args.batch, sampler=sampler, num_workers=4)  # fmt: skip
    val_dl = DataLoader(MammoDataset(val_rows, args.size, False, args.cache),
                        batch_size=args.batch, num_workers=4)  # fmt: skip

    model = build_model(args.arch, pretrained=args.pretrained).to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=args.epochs)
    loss_fn = nn.BCEWithLogitsLoss()
    best_auc = -1.0

    for epoch in range(args.epochs):
        model.train()
        for x, y in train_dl:
            opt.zero_grad()
            loss = loss_fn(model(x.to(device))[:, 0], y.to(device))
            loss.backward()
            opt.step()
        sched.step()
        y_val, p_val = predict(model, val_dl, device)
        threshold = threshold_for_sensitivity(y_val, p_val, args.target_sensitivity)
        m = evaluate(y_val, p_val, threshold)
        print(f"epoch {epoch + 1}: val AUC {m['auc']:.3f} sens {m['sensitivity']:.3f} "
              f"spec {m['specificity']:.3f}")  # fmt: skip
        if m["auc"] > best_auc:
            best_auc = m["auc"]
            args.out.parent.mkdir(parents=True, exist_ok=True)
            checkpoint = {
                "model": model.state_dict(),
                "arch": args.arch,
                "threshold": threshold,
                "image_size": args.size,
                "val_metrics": m,
                "version": f"{args.arch}-{args.out.stem}-e{epoch + 1}",
            }
            torch.save(checkpoint, args.out)
    print(f"best val AUC {best_auc:.3f}, saved to {args.out}")


if __name__ == "__main__":
    main()
