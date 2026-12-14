"""Mammogram loading and preprocessing: DICOM / PNG / JPG -> normalized single-channel image."""

from __future__ import annotations

import io

import cv2
import numpy as np
import pydicom
from pydicom.pixels import apply_voi_lut

IMAGE_SIZE = 512


class ImageError(ValueError):
    pass


def is_dicom(data: bytes) -> bool:
    return len(data) > 132 and data[128:132] == b"DICM"


def read_dicom(data: bytes) -> np.ndarray:
    try:
        ds = pydicom.dcmread(io.BytesIO(data))
        arr = ds.pixel_array.astype(np.float32)
    except Exception as exc:  # noqa: BLE001 - pydicom raises many types
        raise ImageError(f"cannot read DICOM: {exc}") from exc
    if arr.ndim == 3:  # multi-frame: take the first frame
        arr = arr[0]
    try:
        arr = apply_voi_lut(arr, ds).astype(np.float32)
    except Exception:  # noqa: BLE001 - no usable VOI LUT / window, keep raw values
        pass
    if getattr(ds, "PhotometricInterpretation", "") == "MONOCHROME1":
        arr = arr.max() - arr  # bright = dense tissue
    return arr


def read_raster(data: bytes) -> np.ndarray:
    if not data:
        raise ImageError("empty file")
    try:
        img = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
    except cv2.error:
        img = None
    if img is None:
        raise ImageError("cannot decode image (expected DICOM, PNG or JPG)")
    if img.ndim == 3:
        img = cv2.cvtColor(img[..., :3], cv2.COLOR_BGR2GRAY)
    return img.astype(np.float32)


def load_image(data: bytes) -> np.ndarray:
    arr = read_dicom(data) if is_dicom(data) else read_raster(data)
    if arr.size == 0 or arr.ndim != 2:
        raise ImageError("expected a 2D grayscale image")
    return normalize(arr)


def normalize(arr: np.ndarray) -> np.ndarray:
    """Robust min-max to [0, 1] using 0.5 / 99.5 percentiles."""
    lo, hi = np.percentile(arr, [0.5, 99.5])
    if hi <= lo:
        raise ImageError("image is blank")
    return np.clip((arr - lo) / (hi - lo), 0, 1).astype(np.float32)


def breast_bbox(img: np.ndarray) -> tuple[int, int, int, int]:
    """Bounding box (x, y, w, h) of the largest bright region: the breast without background."""
    u8 = (img * 255).astype(np.uint8)
    blur = cv2.GaussianBlur(u8, (5, 5), 0)
    _, mask = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return 0, 0, img.shape[1], img.shape[0]
    return cv2.boundingRect(max(contours, key=cv2.contourArea))


def orient_left(img: np.ndarray) -> tuple[np.ndarray, bool]:
    """Flip so the chest wall is on the left (more tissue in the left half)."""
    half = img.shape[1] // 2
    flipped = bool(img[:, :half].sum() < img[:, half:].sum())
    return (img[:, ::-1].copy() if flipped else img), flipped


def letterbox(img: np.ndarray, size: int = IMAGE_SIZE) -> np.ndarray:
    h, w = img.shape
    scale = size / max(h, w)
    resized = cv2.resize(img, (max(1, round(w * scale)), max(1, round(h * scale))),
                         interpolation=cv2.INTER_AREA)  # fmt: skip
    out = np.zeros((size, size), dtype=np.float32)
    out[: resized.shape[0], : resized.shape[1]] = resized
    return out


def preprocess(data: bytes, size: int = IMAGE_SIZE) -> tuple[np.ndarray, dict]:
    """Full pipeline. Returns (image size x size in [0,1], metadata for mapping back)."""
    img = load_image(data)
    x, y, w, h = breast_bbox(img)
    crop = img[y : y + h, x : x + w]
    crop, flipped = orient_left(crop)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    crop = clahe.apply((crop * 255).astype(np.uint8)).astype(np.float32) / 255
    out = letterbox(crop, size)
    meta = {"bbox": [int(x), int(y), int(w), int(h)], "flipped": flipped,
            "original_shape": list(img.shape)}  # fmt: skip
    return out, meta


def to_png(img: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", (np.clip(img, 0, 1) * 255).astype(np.uint8))
    if not ok:
        raise ImageError("PNG encoding failed")
    return buf.tobytes()


def overlay_heatmap(img: np.ndarray, cam: np.ndarray, alpha: float = 0.4) -> bytes:
    """Color heatmap over the grayscale image, as PNG bytes."""
    cam = cv2.resize(cam.astype(np.float32), (img.shape[1], img.shape[0]))
    heat = cv2.applyColorMap((np.clip(cam, 0, 1) * 255).astype(np.uint8), cv2.COLORMAP_JET)
    base = cv2.cvtColor((img * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    blended = cv2.addWeighted(heat, alpha, base, 1 - alpha, 0)
    ok, buf = cv2.imencode(".png", blended)
    if not ok:
        raise ImageError("PNG encoding failed")
    return buf.tobytes()
