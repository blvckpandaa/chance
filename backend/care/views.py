import hmac
import logging

from django.conf import settings
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.views import HasConsent
from core.permissions import IsPatient

from . import telegram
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
    """Handles '/start <token>' to link a chat to an account."""
    secret = settings.TELEGRAM_WEBHOOK_SECRET
    header = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
    if not secret or not hmac.compare_digest(header, secret):
        return Response(status=403)
    message = request.data.get("message") or {}
    text = (message.get("text") or "").strip()
    chat_id = str((message.get("chat") or {}).get("id", ""))
    if text.startswith("/start ") and chat_id:
        user_id = telegram.consume_link_token(text.split(maxsplit=1)[1])
        user = User.objects.filter(pk=user_id).first() if user_id else None
        if user:
            user.telegram_chat_id = chat_id
            user.save(update_fields=["telegram_chat_id"])
            try:
                telegram.send_message(chat_id, render("telegram_linked", user.language))
            except telegram.TelegramError:
                logger.warning("Could not confirm Telegram link for user %s", user.pk)
    return Response({"ok": True})
