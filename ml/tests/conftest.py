import io

import cv2
import numpy as np
import pytest
from pydicom.dataset import Dataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, generate_uid


def synthetic_breast(h=300, w=200, side="left", lesion=True) -> np.ndarray:
    """Dark background with a bright half-ellipse 'breast' attached to one side."""
    img = np.zeros((h, w), dtype=np.float32)
    cx = 0 if side == "left" else w - 1
    cv2.ellipse(img, (cx, h // 2), (int(w * 0.7), int(h * 0.4)), 0, 0, 360, 0.6, -1)
    if lesion:
        lx = w // 4 if side == "left" else w - w // 4
        cv2.circle(img, (lx, h // 2), 10, 1.0, -1)
    rng = np.random.default_rng(0)
    return np.clip(img + rng.normal(0, 0.02, img.shape), 0, 1).astype(np.float32)


def make_dicom(img: np.ndarray, photometric="MONOCHROME2", patient_name="Doe^Jane") -> bytes:
    arr = (img * 4095).astype(np.uint16)
    if photometric == "MONOCHROME1":
        arr = 4095 - arr
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = "1.2.840.10008.5.1.4.1.1.1.2"  # Digital Mammography
    meta.MediaStorageSOPInstanceUID = generate_uid()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian
    ds = Dataset()
    ds.file_meta = meta
    ds.SOPClassUID = meta.MediaStorageSOPClassUID
    ds.SOPInstanceUID = meta.MediaStorageSOPInstanceUID
    ds.PatientName = patient_name
    ds.PatientID = "123456"
    ds.Modality = "MG"
    ds.set_pixel_data(arr, photometric, 12)
    buf = io.BytesIO()
    ds.save_as(buf, enforce_file_format=True)
    return buf.getvalue()


def make_png(img: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", (img * 255).astype(np.uint8))
    assert ok
    return buf.tobytes()


@pytest.fixture
def breast():
    return synthetic_breast()
