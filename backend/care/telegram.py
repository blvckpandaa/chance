"""Telegram Bot API. Without TELEGRAM_BOT_TOKEN messages go to the log only."""

import logging
import secrets

import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

LINK_TTL = 60 * 60  # one hour


class TelegramError(Exception):
    pass


def send_message(chat_id: str, text: str, *, markup: dict | None = None) -> None:
    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        if settings.DJANGO_ENV not in {"dev", "test"}:
            raise TelegramError("Telegram unavailable")
        logger.info("[Telegram stub] to %s: %s", chat_id, text)
        return
    payload = {"chat_id": chat_id, "text": text}
    if markup:
        payload["reply_markup"] = markup
    try:
        resp = requests.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json=payload,
            timeout=8,
        )
    except requests.RequestException:
        raise TelegramError("Telegram transport unavailable") from None
    if resp.status_code != 200:
        raise TelegramError(f"Telegram sendMessage failed: {resp.status_code}")


def create_link_token(user_id: int) -> str:
    token = secrets.token_urlsafe(24)  # 32 chars of [A-Za-z0-9_-], fits /start payload
    cache.set(f"tg_link:{token}", user_id, LINK_TTL)
    return token


def consume_link_token(token: str) -> int | None:
    key = f"tg_link:{token}"
    user_id = cache.get(key)
    if user_id is not None:
        cache.delete(key)
    return user_id


def deep_link(token: str) -> str:
    return f"https://t.me/{settings.TELEGRAM_BOT_USERNAME}?start={token}"
