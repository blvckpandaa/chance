import hmac

import requests
from django.conf import settings
from django.db import transaction
from django.utils.translation import gettext as _
from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from audit.log import audit
from core.permissions import IsPatient, Role

from .authentication import work_account_enabled, work_session
from .models import OTPCode, PatientProfile, User
from .serializers import (
    OTPRequestSerializer,
    OTPVerifySerializer,
    PatientProfileSerializer,
    UserSerializer,
)
from .sms import SmsError, send_sms, sms_enabled

OTP_TEXT = {
    "ru": "Код входа в кабинет пациентки Chance — {code}. Никому его не сообщайте.",
    "uz": "Chance bemor kabinetiga kirish kodi — {code}. Uni hech kimga aytmang.",
}


class HasConsent(BasePermission):
    message = "Нужно согласие на обработку персональных данных"

    def has_permission(self, request, view):
        profile = getattr(request.user, "patient_profile", None)
        return bool(profile and profile.consent_given)


class OTPRequestView(APIView):
    permission_classes = [AllowAny]
    authentication_classes: list = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp"

    def post(self, request):
        if not sms_enabled():
            return Response({"detail": "SMS unavailable"}, status=503)
        ser = OTPRequestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        phone = ser.validated_data["phone"]
        _otp, code = OTPCode.issue(phone)
        user = User.objects.filter(phone=phone, role=Role.PATIENT).first()
        lang = ser.validated_data.get("language", user.language if user else "ru")
        try:
            send_sms(phone, OTP_TEXT.get(lang, OTP_TEXT["ru"]).format(code=code))
        except (SmsError, requests.RequestException, TimeoutError):
            return Response(
                {"detail": _("Не удалось отправить SMS")},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({"sent": True, "ttl_seconds": int(OTPCode.TTL.total_seconds())})


class OTPVerifyView(APIView):
    permission_classes = [AllowAny]
    authentication_classes: list = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "otp_verify"

    def post(self, request):
        if not sms_enabled():
            return Response({"detail": "SMS unavailable"}, status=503)
        ser = OTPVerifySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        phone, code = ser.validated_data["phone"], ser.validated_data["code"]

        dev_code = settings.DEV_OTP_CODE
        ok = bool(settings.DEBUG and dev_code and hmac.compare_digest(code, dev_code))
        if not ok:
            otp = OTPCode.objects.filter(phone=phone, used=False).order_by("-created_at").first()
            ok = bool(otp and otp.verify(code))
        if not ok:
            failed_user = User.objects.filter(phone=phone, role=Role.PATIENT).first()
            audit(request, "auth.login_failed", actor=failed_user, status_code=400)
            return Response({"detail": _("Неверный или устаревший код")}, status=400)

        with transaction.atomic():
            user, created = User.objects.select_for_update().get_or_create(
                phone=phone,
                role=Role.PATIENT,
                defaults={"language": ser.validated_data.get("language", "ru")},
            )
            if not user.is_active:
                return Response({"detail": _("Аккаунт заблокирован")}, status=403)
            PatientProfile.objects.get_or_create(user=user)

            language = ser.validated_data.get("language")
            if language and language != user.language:
                user.language = language
                user.save(update_fields=["language"])

        return signed_in(request, user, created)


def signed_in(request, user: User, created: bool, method: str = "login") -> Response:
    work = method in {"staff", "staff_password"}
    if (work and not work_account_enabled(user)) or (not work and user.role != Role.PATIENT):
        raise PermissionDenied("account_unavailable")
    audit(request, f"auth.{method}", actor=user, status_code=200)
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    if work:
        refresh["work_session"] = work_session(user)
    response = Response(
        {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "created": created,
            "user": UserSerializer(user).data,
        }
    )
    response["Cache-Control"] = "no-store"
    return response


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        ser = UserSerializer(request.user, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class PatientProfileView(APIView):
    permission_classes = [IsPatient]

    def get_object(self, request):
        profile, _ = PatientProfile.objects.get_or_create(user=request.user)
        return profile

    def get(self, request):
        return Response(PatientProfileSerializer(self.get_object(request)).data)

    def patch(self, request):
        ser = PatientProfileSerializer(self.get_object(request), data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)
