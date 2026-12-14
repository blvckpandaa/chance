from __future__ import annotations

import logging

from .models import AuditLog

logger = logging.getLogger(__name__)


def client_ip(request) -> str | None:
    # Behind nginx: the proxy sets X-Forwarded-For; the first address is the client.
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    ip = forwarded.split(",")[0].strip() if forwarded else request.META.get("REMOTE_ADDR")
    return ip or None


def audit(request, action: str, *, obj=None, patient=None, status_code=None, actor=None) -> None:
    """Write one journal entry. Never breaks the request it records."""
    user = actor or getattr(request, "user", None)
    if user is not None and not user.is_authenticated:
        user = None
    try:
        AuditLog.objects.create(
            actor=user,
            actor_role=getattr(user, "role", "") if user else "",
            action=action,
            patient=patient,
            object_type=type(obj).__name__ if obj is not None else "",
            object_id=str(obj.pk) if obj is not None else "",
            method=request.method,
            path=request.path[:300],
            status_code=status_code,
            ip=client_ip(request),
            user_agent=request.META.get("HTTP_USER_AGENT", "")[:300],
        )
    except Exception:  # noqa: BLE001 - logging must not take the request down
        logger.exception("audit log write failed")
