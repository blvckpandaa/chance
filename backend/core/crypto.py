"""Symmetric encryption for personal data and images (Fernet, AES-128-CBC + HMAC)."""

import base64
import hashlib
import logging
from functools import lru_cache

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

logger = logging.getLogger(__name__)


@lru_cache(maxsize=4)
def _fernet(key: str, secret: str, env: str) -> Fernet:
    if key:
        return Fernet(key.encode())
    if env in {"staging", "prod"}:
        raise ImproperlyConfigured("FIELD_ENCRYPTION_KEY must be set outside dev")
    logger.warning("FIELD_ENCRYPTION_KEY is empty: deriving a dev-only key from SECRET_KEY")
    derived = base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest())
    return Fernet(derived)


def fernet() -> Fernet:
    return _fernet(
        getattr(settings, "FIELD_ENCRYPTION_KEY", ""), settings.SECRET_KEY, settings.DJANGO_ENV
    )


def encrypt_bytes(data: bytes) -> bytes:
    return fernet().encrypt(data)


def decrypt_bytes(token: bytes) -> bytes:
    return fernet().decrypt(token)


def encrypt_str(value: str) -> str:
    return encrypt_bytes(value.encode()).decode()


def decrypt_str(value: str) -> str:
    try:
        return decrypt_bytes(value.encode()).decode()
    except InvalidToken:
        logger.error("Cannot decrypt a field value: wrong FIELD_ENCRYPTION_KEY?")
        raise
