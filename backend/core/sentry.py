"""Remove personal data from Sentry events before they leave the server."""

import re

PHONE_RE = re.compile(r"\+?998\d{9}")
SENSITIVE_KEYS = {
    "phone", "code", "first_name", "last_name", "birth_date", "text", "answers", "access",
    "refresh", "authorization", "cookie", "patient_phone", "telegram_chat_id",
    "telegram_user_id", "init_data", "ticket", "x-telegram-bot-api-secret-token",
    "password", "current_password", "new_password", "credentials", "login", "clinic_code",
}  # fmt: skip
FILTERED = "[filtered]"


def _scrub(value, depth=0):
    if depth > 8:
        return value
    if isinstance(value, dict):
        return {
            k: FILTERED if str(k).lower() in SENSITIVE_KEYS else _scrub(v, depth + 1)
            for k, v in value.items()
        }
    if isinstance(value, list | tuple):
        return [_scrub(v, depth + 1) for v in value]
    if isinstance(value, str):
        return PHONE_RE.sub(FILTERED, value)
    return value


def scrub_event(event, _hint):
    request = event.get("request")
    if request:
        request.pop("data", None)  # request bodies may hold medical data
        request.pop("cookies", None)
        if "headers" in request:
            request["headers"] = _scrub(request["headers"])
        if "query_string" in request:
            request["query_string"] = FILTERED
    event.pop("user", None)
    for key in ("extra", "contexts", "breadcrumbs", "exception", "message", "logentry"):
        if key in event:
            event[key] = _scrub(event[key])
    return event
