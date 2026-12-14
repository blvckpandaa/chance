"""Build one index CSV (path, label, patient_id, split, source) from local dataset copies.

Datasets are NOT downloaded here: get them yourself under their licences.
  VinDr-Mammo (PhysioNet, credentialed access): breast-level_annotations.csv + images/
  CBIS-DDSM (TCIA): *_case_description_*.csv + DICOM tree

Labels ("suspicious" = 1):
  VinDr: BI-RADS 4-5 -> 1, BI-RADS 1-2 -> 0, BI-RADS 3 dropped by default (probably benign).
  CBIS:  MALIGNANT -> 1, BENIGN / BENIGN_WITHOUT_CALLBACK -> 0 (all CBIS images are abnormal,
         so CBIS negatives are benign findings, not normal screens).

Usage:
  python -m train.prepare --vindr data/vindr --cbis data/cbis --out data/index.csv
"""

from __future__ import annotations

import argparse
import csv
import hashlib
from pathlib import Path

FIELDS = ["path", "label", "patient_id", "split", "source"]


def vindr_rows(root: Path, keep_birads3: bool = False):
    with (root / "breast-level_annotations.csv").open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            birads = int(r["breast_birads"].split()[-1])
            if birads == 3 and not keep_birads3:
                continue
            path = root / "images" / r["study_id"] / f"{r['image_id']}.dicom"
            yield {
                "path": str(path),
                "label": int(birads >= 4),
                "patient_id": f"vindr-{r['study_id']}",
                "split": "test" if r["split"] == "test" else "",
                "source": "vindr",
            }


def cbis_rows(root: Path):
    seen = set()
    for desc in sorted(root.glob("*case_description*.csv")):
        test = "test" in desc.name.lower()
        with desc.open(encoding="utf-8") as f:
            for r in csv.DictReader(f):
                rel = r["image file path"].strip()
                if rel in seen:
                    continue
                seen.add(rel)
                matches = list((root / Path(rel).parts[0]).rglob("*.dcm"))
                if not matches:
                    continue
                yield {
                    "path": str(sorted(matches)[0]),
                    "label": int(r["pathology"].strip().upper() == "MALIGNANT"),
                    "patient_id": f"cbis-{r['patient_id']}",
                    "split": "test" if test else "",
                    "source": "cbis",
                }


def assign_split(patient_id: str, val_fraction: float = 0.15) -> str:
    """Deterministic patient-level split, so one woman never lands in two splits."""
    h = int(hashlib.sha256(patient_id.encode()).hexdigest()[:8], 16) / 0xFFFFFFFF
    return "val" if h < val_fraction else "train"


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--vindr", type=Path)
    ap.add_argument("--cbis", type=Path)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--keep-birads3", action="store_true")
    args = ap.parse_args(argv)

    rows = []
    if args.vindr:
        rows += list(vindr_rows(args.vindr, args.keep_birads3))
    if args.cbis:
        rows += list(cbis_rows(args.cbis))
    for r in rows:
        r["split"] = r["split"] or assign_split(r["patient_id"])
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)
    for split in ("train", "val", "test"):
        part = [r for r in rows if r["split"] == split]
        print(f"{split}: {len(part)} images, {sum(r['label'] for r in part)} suspicious")


if __name__ == "__main__":
    main()
