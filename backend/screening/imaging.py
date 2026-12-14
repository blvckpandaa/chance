"""Server-side image handling: type detection, preview PNG, encrypted storage."""

from __future__ import annotations

import io

import numpy as np
import pydicom
from django.core.files.base import ContentFile
from PIL import Image
from pydicom.pixels import apply_voi_lut

from core.crypto import decrypt_bytes, encrypt_bytes

PREVIEW_MAX = 2048
MAX_UPLOAD = 100 * 1024 * 1024


class ImageError(ValueError):
    pass


def detect_format(data: bytes) -> str:
    if len(data) > 132 and data[128:132] == b"DICM":
        return "dicom"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    raise ImageError("Поддерживаются DICOM, PNG и JPG")


def _dicom_to_array(data: bytes) -> np.ndarray:
    ds = pydicom.dcmread(io.BytesIO(data))
    arr = ds.pixel_array
    if arr.ndim == 3 and getattr(ds, "SamplesPerPixel", 1) == 1:
        arr = arr[0]
    try:
        arr = apply_voi_lut(arr, ds)
    except Exception:  # noqa: BLE001 - no usable window: keep raw values
        pass
    arr = arr.astype(np.float32)
    if getattr(ds, "PhotometricInterpretation", "") == "MONOCHROME1":
        arr = arr.max() - arr
    lo, hi = np.percentile(arr, [0.5, 99.5])
    arr = np.clip((arr - lo) / max(hi - lo, 1e-6), 0, 1)
    return (arr * 255).astype(np.uint8)


def preview_png(data: bytes) -> bytes:
    """Grayscale PNG for the browser (DICOM is not viewable there)."""
    try:
        if detect_format(data) == "dicom":
            img = Image.fromarray(_dicom_to_array(data))
        else:
            img = Image.open(io.BytesIO(data))
            img.load()
            img = img.convert("L")
    except ImageError:
        raise
    except Exception as exc:  # noqa: BLE001 - corrupt files raise many types
        raise ImageError("Не удалось прочитать изображение") from exc
    img.thumbnail((PREVIEW_MAX, PREVIEW_MAX))
    out = io.BytesIO()
    img.save(out, format="PNG")
    return out.getvalue()


def encrypted_file(data: bytes) -> ContentFile:
    return ContentFile(encrypt_bytes(data), name="x.enc")


def read_decrypted(field) -> bytes:
    with field.open("rb") as f:
        return decrypt_bytes(f.read())
