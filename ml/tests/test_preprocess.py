import numpy as np
import pytest

from app import preprocess as pp

from .conftest import make_dicom, make_png, synthetic_breast


def test_dicom_and_png_give_same_normalized_image(breast):
    a = pp.load_image(make_dicom(breast))
    b = pp.load_image(make_png(breast))
    assert a.shape == b.shape == breast.shape
    assert a.min() >= 0 and a.max() <= 1
    assert np.corrcoef(a.ravel(), b.ravel())[0, 1] > 0.98


def test_monochrome1_is_inverted(breast):
    m2 = pp.load_image(make_dicom(breast, "MONOCHROME2"))
    m1 = pp.load_image(make_dicom(breast, "MONOCHROME1"))
    assert np.corrcoef(m1.ravel(), m2.ravel())[0, 1] > 0.98  # same orientation of intensities


def test_background_cropped(breast):
    padded = np.zeros((500, 500), dtype=np.float32)
    padded[100:400, 0:200] = breast
    x, y, w, h = pp.breast_bbox(pp.normalize(padded))
    # breast ellipse spans rows ~130..370 and columns 0..~140 of the padded image
    assert x <= 5 and 115 <= y <= 140 and 360 <= y + h <= 385 and 120 <= w <= 160


def test_orientation_normalized_to_left():
    right = synthetic_breast(side="right")
    img, flipped = pp.orient_left(right)
    assert flipped
    assert img[:, : img.shape[1] // 2].sum() > img[:, img.shape[1] // 2 :].sum()
    _, flipped = pp.orient_left(synthetic_breast(side="left"))
    assert not flipped


def test_full_pipeline_shape_and_meta(breast):
    out, meta = pp.preprocess(make_dicom(breast), size=256)
    assert out.shape == (256, 256) and out.dtype == np.float32
    assert 0 <= out.min() and out.max() <= 1
    assert set(meta) == {"bbox", "flipped", "original_shape"}


@pytest.mark.parametrize("data", [b"", b"not an image", b"\x00" * 200])
def test_garbage_rejected(data):
    with pytest.raises(pp.ImageError):
        pp.load_image(data)


def test_blank_image_rejected():
    with pytest.raises(pp.ImageError):
        pp.load_image(make_png(np.zeros((50, 50), dtype=np.float32)))


def test_overlay_is_png(breast):
    png = pp.overlay_heatmap(breast, np.random.default_rng(0).random((16, 16)))
    assert png[:8] == b"\x89PNG\r\n\x1a\n"
