"""SMS via Eskiz (notify.eskiz.uz). Only development and tests may use the stub."""

import logging

import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

ESKIZ_BASE = "https://notify.eskiz.uz/api"
TOKEN_CACHE_KEY = "eskiz_token"


class SmsError(Exception):
    pass


def _eskiz_token(force: bool = False) -> str:
    token = None if force else cache.get(TOKEN_CACHE_KEY)
    if token:
        return token
    resp = requests.post(
        f"{ESKIZ_BASE}/auth/login",
        data={"email": settings.ESKIZ_EMAIL, "password": settings.ESKIZ_PASSWORD},
        timeout=10,
    )
    if resp.status_code != 200:
        raise SmsError(f"Eskiz login failed: {resp.status_code}")
    try:
        token = resp.json()["data"]["token"]
    except (KeyError, TypeError, ValueError) as exc:
        raise SmsError("Invalid response from the SMS provider") from exc
    cache.set(TOKEN_CACHE_KEY, token, 60 * 60 * 24 * 25)  # token lives 30 days
    return token


def sms_enabled() -> bool:
    return settings.DJANGO_ENV in {"dev", "test"} or bool(
        settings.ESKIZ_EMAIL and settings.ESKIZ_PASSWORD
    )


def send_sms(phone: str, text: str) -> None:
    if not (settings.ESKIZ_EMAIL and settings.ESKIZ_PASSWORD):
        if not sms_enabled():
            raise SmsError("SMS is not configured")
        logger.info("[SMS stub] to %s: %s", phone, text)
        return
    payload = {"mobile_phone": phone.lstrip("+"), "message": text, "from": settings.ESKIZ_FROM}
    for attempt in range(2):
        headers = {"Authorization": f"Bearer {_eskiz_token(force=attempt > 0)}"}
        resp = requests.post(
            f"{ESKIZ_BASE}/message/sms/send", data=payload, headers=headers, timeout=10
        )
        if resp.status_code == 401 and attempt == 0:
            continue
        if resp.status_code >= 400:
            raise SmsError(f"Eskiz send failed: {resp.status_code}")
        return
