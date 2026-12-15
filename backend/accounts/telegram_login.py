"""Short-lived Telegram authentication. Telegram reminder links never grant access."""

import hashlib
import hmac
import json
import re
import secrets
import time
from urllib.parse import parse_qsl

from django.conf import settings
from django.core.cache import cache
from django.db import IntegrityError, transaction
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from care.telegram import deep_link
from core.permissions import Role

from .models import Language, OTPCode, PatientProfile, User
from .sms import sms_enabled
from .views import signed_in

TTL = 300


def enabled():
    return bool(
        settings.TELEGRAM_BOT_TOKEN
        and settings.TELEGRAM_BOT_USERNAME
        and settings.TELEGRAM_WEBHOOK_SECRET
        and settings.SITE_URL.startswith("https://")
    )


def validate_init_data(raw: str) -> int:
    """Telegram Mini App data-check-string. Never trust initDataUnsafe or a client ID."""
    try:
        pairs = parse_qsl(raw, keep_blank_values=True, strict_parsing=True, max_num_fields=32)
        fields = dict(pairs)
        if len(pairs) != len(fields) or any(
            not re.fullmatch("[a-z_0-9]+", key) or "\n" in value for key, value in pairs
        ):
            raise ValueError
        supplied = fields.pop("hash")
        check = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
        key = hmac.digest(b"WebAppData", settings.TELEGRAM_BOT_TOKEN.encode(), "sha256")
        digest = hmac.new(key, check.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(supplied, digest):
            raise ValueError
        age = int(time.time()) - int(fields["auth_date"])
        user = json.loads(fields["user"])
        uid = user["id"]
        if (
            not -30 <= age <= TTL
            or type(uid) is not int
            or not 0 < uid < 2**53
            or user.get("is_bot")
        ):
            raise ValueError
        if not cache.add(f"tg:used:{digest}", True, TTL + 60):
            raise ValueError
    except (KeyError, TypeError, ValueError, RecursionError) as exc:
        raise PermissionDenied("invalid_launch") from exc
    return uid


def reference(ticket: str) -> str:
    # Only the public reference, never the browser's redemption key, goes into t.me.
    return hashlib.sha256(ticket.encode()).hexdigest()[:32]


def pending(ref: str) -> dict | None:
    state = cache.get(f"tg:request:{ref}")
    if state and state["expires"] > time.time() and not cache.get(f"tg:spent:{ref}"):
        return state
    return None


def bind_chat(ref: str, uid: int) -> bool:
    return cache.add(f"tg:sender:{ref}", uid, TTL) or cache.get(f"tg:sender:{ref}") == uid


def wait_for_contact(uid: int, ref: str):
    cache.set(f"tg:contact:{uid}", ref, TTL)


def identify(ref: str, uid: int, phone: str | None, *, web: bool) -> str:
    """Only called by the authenticated bot handler. No code leaves in an API response."""
    code = f"{secrets.randbelow(1000000):06d}" if web else ""
    cache.set(
        f"tg:identity:{ref}",
        {"uid": uid, "phone": phone, "digest": OTPCode.hash_code(ref, code) if web else None},
        TTL,
    )
    return code


def linked_patient(uid: int) -> bool:
    return User.objects.filter(role=Role.PATIENT, telegram_user_id=uid).exists()


def login(request, uid, language, phone=None):
    try:
        with transaction.atomic():
            users = User.objects.select_for_update()
            user = users.filter(role=Role.PATIENT, telegram_user_id=uid).first()
            created = False
            if user is None and phone:
                user, created = users.get_or_create(
                    phone=phone, role=Role.PATIENT, defaults={"language": language}
                )
            if (
                user is None
                or not user.is_active
                or user.telegram_user_id not in (None, uid)
                or (phone and user.phone != phone)
            ):
                raise PermissionDenied("account_unavailable")
            if user.telegram_user_id is None:
                user.telegram_user_id = uid
                user.save(update_fields=["telegram_user_id"])
            PatientProfile.objects.get_or_create(user=user)
    except IntegrityError as exc:
        raise PermissionDenied("account_unavailable") from exc
    return signed_in(request, user, created, "telegram")


class PublicView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]


class MethodsView(PublicView):
    def get(self, request):
        return Response({"telegram": enabled(), "sms": sms_enabled()})


class StartSerializer(serializers.Serializer):
    language = serializers.ChoiceField(choices=Language.choices, default="ru")
    init_data = serializers.CharField(max_length=12288, required=False, trim_whitespace=False)


class TelegramStart(PublicView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "tg_start"

    def post(self, request):
        if not enabled():
            return Response(status=503)
        form = StartSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        args = form.validated_data
        language = args["language"]
        uid = validate_init_data(args["init_data"]) if "init_data" in args else None
        if uid and linked_patient(uid):
            return login(request, uid, language)
        ticket = secrets.token_urlsafe(32)
        ref = reference(ticket)
        cache.set(
            f"tg:request:{ref}",
            {"language": language, "uid": uid, "expires": time.time() + TTL},
            TTL,
        )
        data = {"ticket": ticket, "expires_in": TTL}
        if uid:
            bind_chat(ref, uid)
            wait_for_contact(uid, ref)
        else:
            data["url"] = deep_link("web_" + ref)
        return Response(data, headers={"Cache-Control": "no-store"})


class VerifySerializer(serializers.Serializer):
    ticket = serializers.RegexField(r"^[a-zA-Z0-9_-]{43}$")
    code = serializers.RegexField(r"^[0-9]{6}$", required=False)


class TelegramVerify(PublicView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "tg_verify"

    def post(self, request):
        if not enabled():
            return Response(status=503)
        form = VerifySerializer(data=request.data)
        form.is_valid(raise_exception=True)
        ref = reference(form.validated_data["ticket"])
        state = pending(ref)
        if not state:
            raise ValidationError("expired")
        identity = cache.get(f"tg:identity:{ref}")
        if state["uid"] and not identity:
            problem = cache.get(f"tg:problem:{ref}")
            if problem:
                return Response({"detail": problem}, status=400)
            return Response({"pending": True}, status=202)
        if not state["uid"]:
            # The browser always needs both its own secret ticket and the code from the bot.
            key = f"tg:attempts:{ref}"
            cache.add(key, 0, TTL)
            try:
                attempts = cache.incr(key)
            except ValueError as exc:
                raise ValidationError("expired") from exc
            if attempts > OTPCode.MAX_ATTEMPTS:
                cache.set(f"tg:spent:{ref}", True, TTL)
                return Response({"detail": "expired"}, status=400)
            code = form.validated_data.get("code", "")
            if (
                not identity
                or not code
                or not hmac.compare_digest(identity["digest"], OTPCode.hash_code(ref, code))
            ):
                return Response({"detail": "invalid_code"}, status=400)
        elif state["uid"] != identity["uid"]:
            raise PermissionDenied("invalid_contact")
        # add() is atomic across all workers with the production Redis cache.
        if not cache.add(f"tg:spent:{ref}", True, TTL):
            raise ValidationError("expired")
        cache.delete_many([f"tg:identity:{ref}", f"tg:request:{ref}"])
        return login(request, identity["uid"], state["language"], identity["phone"])
