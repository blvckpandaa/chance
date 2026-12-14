import base64
import time

import numpy as np
from fastapi.testclient import TestClient

from app.main import create_app

from .conftest import make_dicom, make_png


class FakePredictor:
    version = "fake-1"
    threshold = 0.5
    image_size = 128

    def __init__(self, prob=0.8):
        self.prob = prob
        self.calls = 0

    def predict(self, img):
        self.calls += 1
        assert img.shape == (128, 128)
        cam = np.zeros_like(img)
        cam[40:60, 40:60] = 1
        return self.prob, cam


def test_health_without_model():
    body = TestClient(create_app(load=False)).get("/health").json()
    assert body == {"status": "ok", "model_loaded": False, "model_version": None,
                    "image_size": 512}  # fmt: skip


def test_no_model_returns_503(breast):
    client = TestClient(create_app(load=False))
    resp = client.post("/v1/predict", files={"file": ("a.png", make_png(breast))})
    assert resp.status_code == 503


def test_predict_returns_probability_and_heatmap(breast):
    client = TestClient(create_app(FakePredictor(0.8)))
    resp = client.post("/v1/predict", files={"file": ("a.dcm", make_dicom(breast))})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["probability"] == 0.8 and body["label"] == "suspicious"
    assert body["model_version"] == "fake-1"
    for key in ("image_png", "heatmap_png", "overlay_png"):
        assert base64.b64decode(body[key])[:4] == b"\x89PNG"
    assert "not a diagnosis" in body["disclaimer"]


def test_job_queue(breast):
    predictor = FakePredictor(0.2)
    client = TestClient(create_app(predictor))
    job = client.post("/v1/jobs", files={"file": ("a.png", make_png(breast))}).json()
    assert job["status"] in {"queued", "running", "done"}
    for _ in range(100):
        state = client.get(f"/v1/jobs/{job['job_id']}").json()
        if state["status"] in {"done", "error"}:
            break
        time.sleep(0.02)
    assert state["status"] == "done", state
    assert state["result"]["label"] == "normal"
    assert client.get("/v1/jobs/unknown").status_code == 404


def test_bad_image_is_422_sync_and_error_in_job():
    client = TestClient(create_app(FakePredictor()))
    assert client.post("/v1/predict", files={"file": ("a.png", b"garbage")}).status_code == 422
    job = client.post("/v1/jobs", files={"file": ("a.png", b"garbage")}).json()
    for _ in range(100):
        state = client.get(f"/v1/jobs/{job['job_id']}").json()
        if state["status"] == "error":
            break
        time.sleep(0.02)
    assert state["status"] == "error" and "decode" in state["error"]
