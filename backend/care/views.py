import hmac
import logging

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts import telegram_login
from accounts.models import User
from accounts.sms import sms_enabled
from accounts.views import HasConsent
from core.permissions import IsPatient, Role

from . import bot, telegram
from .messages import render
from .models import Reminder
from .schedule import current_due_date, last_mammogram_date, refresh_mammogram_reminder

logger = logging.getLogger(__name__)


class ReminderSerializer(serializers.ModelSerializer):
    class Meta:
        model = Reminder
        fields = ["id", "kind", "scheduled_for", "status", "sent_via", "sent_at"]


class ScreeningUpdateSerializer(serializers.Serializer):
    last_mammogram_date = serializers.DateField(allow_null=True)

    def validate_last_mammogram_date(self, value):
        if value and value > timezone.localdate():
            raise serializers.ValidationError("Дата в будущем")
        return value


class ScreeningView(APIView):
    """Patient's mammography schedule and reminders."""

    permission_classes = [IsPatient, HasConsent]

    def payload(self, user):
        return {
            "last_mammogram_date": last_mammogram_date(user),
            "next_due": current_due_date(user),
            "telegram_linked": bool(user.telegram_chat_id),
            "sms_enabled": sms_enabled(),
            "telegram_enabled": bool(settings.TELEGRAM_BOT_USERNAME),
            "reminders": ReminderSerializer(user.reminders.all()[:20], many=True).data,
        }

    def get(self, request):
        return Response(self.payload(request.user))

    def patch(self, request):
        ser = ScreeningUpdateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        profile = request.user.patient_profile
        profile.last_mammogram_date = ser.validated_data["last_mammogram_date"]
        profile.save(update_fields=["last_mammogram_date", "updated_at"])
        refresh_mammogram_reminder(request.user)
        return Response(self.payload(request.user))


class TelegramLinkView(APIView):
    permission_classes = [IsPatient]

    def post(self, request):
        if not settings.TELEGRAM_BOT_USERNAME:
            return Response({"detail": "Telegram-бот не настроен"}, status=503)
        if request.user.telegram_user_id:
            request.user.telegram_chat_id = str(request.user.telegram_user_id)
            request.user.save(update_fields=["telegram_chat_id"])
            return Response({"linked": True})
        token = telegram.create_link_token(request.user.id)
        return Response({"url": telegram.deep_link(token)})

    def delete(self, request):
        request.user.telegram_chat_id = ""
        request.user.save(update_fields=["telegram_chat_id"])
        return Response(status=204)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def telegram_webhook(request):
    """Accept private, authenticated Telegram updates only."""
    secret = settings.TELEGRAM_WEBHOOK_SECRET
    header = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
    if not secret or not hmac.compare_digest(header.encode(), secret.encode()):
        return Response(status=403)
    message = request.data.get("message") or {}
    chat = message.get("chat") or {}
    sender = message.get("from") or {}
    uid = sender.get("id")
    if (
        chat.get("type") != "private"
        or type(uid) is not int
        or uid <= 0
        or chat.get("id") != uid
        or sender.get("is_bot")
    ):
        return Response({"ok": True})
    update_id = request.data.get("update_id")
    key = f"tg:update:{update_id}"
    if type(update_id) is not int or not cache.add(key, True, 86400):
        return Response({"ok": True})
    try:
        if telegram_login.enabled() and bot.handle(message, uid):
            return Response({"ok": True})
    except telegram.TelegramError:
        cache.delete(key)
        return Response(status=503)
    text = (message.get("text") or "").strip()
    chat_id = str((message.get("chat") or {}).get("id", ""))
    if text.startswith("/start ") and chat_id:
        user_id = telegram.consume_link_token(text.split(maxsplit=1)[1])
        user = User.objects.filter(pk=user_id, role=Role.PATIENT).first() if user_id else None
        if user and user.is_active and user.telegram_user_id in (None, uid):
            user.telegram_chat_id = chat_id
            user.save(update_fields=["telegram_chat_id"])
            try:
                telegram.send_message(chat_id, render("telegram_linked", user.language))
            except telegram.TelegramError:
                logger.warning("Could not confirm Telegram link for user %s", user.pk)
    return Response({"ok": True})
