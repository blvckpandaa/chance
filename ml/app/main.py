"""Inference service. AI output is a hint for the doctor, never a diagnosis.

POST /v1/jobs            upload an image -> job id (queued, processed one at a time)
GET  /v1/jobs/{id}       status and result: probability, label, heatmap and overlay (PNG, base64)
POST /v1/predict         same pipeline, synchronous (small loads, tests)
"""

from __future__ import annotations

import base64
import logging
import os
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol

import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile

from .preprocess import IMAGE_SIZE, ImageError, overlay_heatmap, preprocess, to_png

logger = logging.getLogger(__name__)
MAX_UPLOAD = 100 * 1024 * 1024
DISCLAIMER = "AI hint for the doctor, not a diagnosis"


class Predictor(Protocol):
    version: str
    threshold: float
    image_size: int

    def predict(self, img: np.ndarray) -> tuple[float, np.ndarray]: ...


def load_predictor() -> Predictor | None:
    path = Path(os.environ.get("ML_MODEL_PATH", "checkpoints/model.pt"))
    if not path.exists():
        logger.warning("No model checkpoint at %s: inference disabled", path)
        return None
    from .model import TorchPredictor  # torch is imported only when a model exists

    return TorchPredictor(path)


@dataclass
class Job:
    id: str
    status: str = "queued"  # queued | running | done | error
    created: float = field(default_factory=time.time)
    result: dict | None = None
    error: str | None = None


class Service:
    def __init__(self, predictor: Predictor | None, max_jobs: int = 1000):
        self.predictor = predictor
        self.jobs: dict[str, Job] = {}
        self.lock = threading.Lock()
        self.pool = ThreadPoolExecutor(max_workers=1)  # one model, one image at a time
        self.max_jobs = max_jobs

    def analyze(self, data: bytes) -> dict:
        if self.predictor is None:
            raise RuntimeError("model is not available")
        img, meta = preprocess(data, self.predictor.image_size)
        prob, cam = self.predictor.predict(img)
        return {
            "probability": round(prob, 4),
            "label": "suspicious" if prob >= self.predictor.threshold else "normal",
            "threshold": self.predictor.threshold,
            "model_version": self.predictor.version,
            "image_png": base64.b64encode(to_png(img)).decode(),
            "heatmap_png": base64.b64encode(to_png(cam)).decode(),
            "overlay_png": base64.b64encode(overlay_heatmap(img, cam)).decode(),
            "preprocess": meta,
            "disclaimer": DISCLAIMER,
        }

    def _run(self, job: Job, data: bytes) -> None:
        job.status = "running"
        try:
            job.result = self.analyze(data)
            job.status = "done"
        except ImageError as exc:
            job.status, job.error = "error", str(exc)
        except Exception as exc:  # noqa: BLE001 - report any failure to the caller
            logger.exception("job %s failed", job.id)
            job.status, job.error = "error", f"internal error: {type(exc).__name__}"

    def submit(self, data: bytes) -> Job:
        job = Job(id=uuid.uuid4().hex)
        with self.lock:
            if len(self.jobs) >= self.max_jobs:  # drop the oldest finished jobs
                done = sorted(
                    (j for j in self.jobs.values() if j.status in ("done", "error")),
                    key=lambda j: j.created,
                )
                for old in done[: len(self.jobs) - self.max_jobs + 1]:
                    self.jobs.pop(old.id, None)
            self.jobs[job.id] = job
        self.pool.submit(self._run, job, data)
        return job


def create_app(predictor: Predictor | None = None, *, load: bool = True) -> FastAPI:
    service = Service(predictor if predictor is not None or not load else load_predictor())
    app = FastAPI(title="rak-ml", version="0.1.0")
    app.state.service = service

    async def read_upload(file: UploadFile) -> bytes:
        data = await file.read(MAX_UPLOAD + 1)
        if len(data) > MAX_UPLOAD:
            raise HTTPException(413, "file too large")
        if not data:
            raise HTTPException(400, "empty file")
        return data

    def require_model():
        if service.predictor is None:
            raise HTTPException(503, "model is not trained or not loaded")

    @app.get("/health")
    def health() -> dict:
        p = service.predictor
        return {
            "status": "ok",
            "model_loaded": p is not None,
            "model_version": p.version if p else None,
            "image_size": p.image_size if p else IMAGE_SIZE,
        }

    @app.post("/v1/jobs", status_code=202)
    async def create_job(file: UploadFile = File(...)) -> dict:
        require_model()
        job = service.submit(await read_upload(file))
        return {"job_id": job.id, "status": job.status}

    @app.get("/v1/jobs/{job_id}")
    def get_job(job_id: str) -> dict:
        job = service.jobs.get(job_id)
        if not job:
            raise HTTPException(404, "job not found")
        return {"job_id": job.id, "status": job.status, "result": job.result, "error": job.error}

    @app.post("/v1/predict")
    async def predict(file: UploadFile = File(...)) -> dict:
        require_model()
        try:
            return service.analyze(await read_upload(file))
        except ImageError as exc:
            raise HTTPException(422, str(exc)) from exc

    return app


app = create_app()
