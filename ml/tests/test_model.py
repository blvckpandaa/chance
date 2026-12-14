"""Model and Grad-CAM tests. Skipped where torch is not installed (CI installs it)."""

import numpy as np
import pytest

torch = pytest.importorskip("torch")

from app.model import GradCAM, TorchPredictor, build_model, to_tensor  # noqa: E402


def test_gradcam_shape_and_range():
    model = build_model("resnet18").eval()
    cam = GradCAM(model, model.layer4)
    img = np.random.default_rng(0).random((128, 128)).astype(np.float32)
    prob, heat = cam(to_tensor(img))
    assert 0 <= prob <= 1
    assert heat.shape == (128, 128)
    assert heat.min() >= 0 and heat.max() <= 1


def test_checkpoint_roundtrip(tmp_path):
    model = build_model("resnet18")
    path = tmp_path / "m.pt"
    torch.save({"model": model.state_dict(), "arch": "resnet18", "threshold": 0.3,
                "image_size": 128, "version": "t1"}, path)  # fmt: skip
    p = TorchPredictor(path)
    assert (p.version, p.threshold, p.image_size) == ("t1", 0.3, 128)
    prob, heat = p.predict(np.zeros((128, 128), dtype=np.float32) + 0.5)
    assert 0 <= prob <= 1 and heat.shape == (128, 128)
