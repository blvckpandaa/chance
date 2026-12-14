from __future__ import annotations

import base64
import logging
import time

import requests
from celery import shared_task
from django.conf import settings
from django.utils import timezone

from .imaging import encrypted_file, read_decrypted
from .models import AIResult, Mammogram

logger = logging.getLogger(__name__)
POLL_INTERVAL = 2.0
POLL_TIMEOUT = 300.0


def anonymize_for_ai(data: bytes, file_format: str) -> bytes:
    """Replaced in stage 8 by real de-identification. Identity for raster images."""
    return data


def call_ml(data: bytes, sleep=time.sleep) -> dict:
    """Submit to the ML queue and wait for the result. Raises on failure."""
    base = settings.ML_SERVICE_URL.rstrip("/")
    resp = requests.post(f"{base}/v1/jobs", files={"file": ("image", data)}, timeout=60)
    if resp.status_code == 503:
        raise ModelUnavailable(resp.text[:200])
    resp.raise_for_status()
    job_id = resp.json()["job_id"]
    waited = 0.0
    while waited < POLL_TIMEOUT:
        state = requests.get(f"{base}/v1/jobs/{job_id}", timeout=30).json()
        if state["status"] == "done":
            return state["result"]
        if state["status"] == "error":
            raise RuntimeError(state.get("error") or "ML job failed")
        sleep(POLL_INTERVAL)
        waited += POLL_INTERVAL
    raise TimeoutError("ML job timed out")


class ModelUnavailable(Exception):
    pass


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def analyze_mammogram(self, mammogram_id: int) -> str:
    mammo = Mammogram.objects.get(pk=mammogram_id)
    ai, _ = AIResult.objects.get_or_create(mammogram=mammo)
    mammo.status = Mammogram.Status.ANALYZING
    mammo.save(update_fields=["status"])
    try:
        data = anonymize_for_ai(read_decrypted(mammo.file), mammo.file_format)
        result = call_ml(data)
    except ModelUnavailable as exc:
        ai.status, ai.error = AIResult.Status.UNAVAILABLE, str(exc)[:300]
        ai.save(update_fields=["status", "error"])
        _set_status(mammo, Mammogram.Status.AI_UNAVAILABLE)
        return ai.status
    except (requests.RequestException, TimeoutError) as exc:
        if self.request.retries < self.max_retries:
            raise self.retry(exc=exc) from exc
        ai.status, ai.error = AIResult.Status.ERROR, str(exc)[:300]
        ai.save(update_fields=["status", "error"])
        _set_status(mammo, Mammogram.Status.AI_UNAVAILABLE)
        return ai.status
    except Exception as exc:  # noqa: BLE001 - never leave the study stuck in "analyzing"
        logger.exception("AI analysis failed for mammogram %s", mammogram_id)
        ai.status, ai.error = AIResult.Status.ERROR, str(exc)[:300]
        ai.save(update_fields=["status", "error"])
        _set_status(mammo, Mammogram.Status.AI_UNAVAILABLE)
        return ai.status

    ai.probability = result["probability"]
    ai.label = result["label"]
    ai.threshold = result["threshold"]
    ai.model_version = result["model_version"]
    ai.image.save("x.enc", encrypted_file(base64.b64decode(result["image_png"])), save=False)
    ai.overlay.save("x.enc", encrypted_file(base64.b64decode(result["overlay_png"])), save=False)
    ai.status = AIResult.Status.DONE
    ai.finished_at = timezone.now()
    ai.error = ""
    ai.save()
    _set_status(mammo, Mammogram.Status.ANALYZED)
    return ai.status


def _set_status(mammo: Mammogram, status: str) -> None:
    # A doctor may have written the report while the AI was running: keep "reported".
    Mammogram.objects.filter(pk=mammo.pk).exclude(status=Mammogram.Status.REPORTED).update(
        status=status
    )
