"""Work accounts are provisioned by managers. A contact number is never a work login."""

import secrets

from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import (
    CommonPasswordValidator,
    MinimumLengthValidator,
    NumericPasswordValidator,
    UserAttributeSimilarityValidator,
    validate_password,
)
from django.core.exceptions import ValidationError
from django.db import transaction
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle
from rest_framework.views import APIView

from audit.log import audit
from core.permissions import IsStaff, Role

from .authentication import work_account_enabled
from .models import User
from .views import signed_in

PLATFORM_CODE = "CHANCE"


def clinic_code(user):
    return PLATFORM_CODE if user.role == Role.SUPERADMIN else user.clinic.code


def issue_credentials(user):
    if user.role not in IsStaff.roles:
        raise ValueError("Staff account required")
    password = secrets.token_urlsafe(18)
    user.set_password(password)
    user.save(update_fields=["password"])
    return {"clinic_code": clinic_code(user), "login": user.login, "password": password}


class WorkLoginSerializer(serializers.Serializer):
    clinic_code = serializers.CharField(max_length=16)
    login = serializers.CharField(max_length=32)
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class WorkLoginThrottle(SimpleRateThrottle):
    scope = "staff_account"

    def get_cache_key(self, request, view):
        data = request.data
        if not hasattr(data, "get"):
            return None
        login = data.get("login")
        if not isinstance(login, str) or len(login.strip()) > 32:
            return None
        return self.cache_format % {"scope": self.scope, "ident": login.strip().lower()}


class WorkLogin(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle, WorkLoginThrottle]
    throttle_scope = "staff_login"

    def post(self, request):
        form = WorkLoginSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        fields = form.validated_data
        user = (
            User.objects.filter(login=fields["login"].lower(), role__in=IsStaff.roles)
            .select_related("clinic", "doctor_profile")
            .first()
        )
        # Keep the same hashing cost for an unknown login.
        if user is None:
            make_password(fields["password"])
        if (
            user is None
            or not user.check_password(fields["password"])
            or not work_account_enabled(user)
            or fields["clinic_code"].upper() != clinic_code(user)
        ):
            audit(request, "auth.staff_failed", actor=user, status_code=401)
            return Response({"detail": "invalid_credentials"}, status=401)
        return signed_in(request, user, False, "staff")


class PasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)
    new_password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class ChangePassword(APIView):
    permission_classes = [IsStaff]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "staff_password"

    @transaction.atomic
    def post(self, request):
        form = PasswordSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        current = form.validated_data["current_password"]
        new = form.validated_data["new_password"]
        user = User.objects.select_for_update().get(pk=request.user.pk)
        if not user.check_password(current):
            return Response({"detail": "wrong_password"}, status=400)
        try:
            validate_password(
                new,
                user,
                [
                    MinimumLengthValidator(12),
                    NumericPasswordValidator(),
                    CommonPasswordValidator(),
                    UserAttributeSimilarityValidator(["login", "phone"]),
                ],
            )
        except ValidationError:
            return Response({"detail": "weak_password"}, status=400)
        if new == current:
            return Response({"detail": "weak_password"}, status=400)
        user.set_password(new)
        user.save(update_fields=["password"])
        return signed_in(request, user, False, "staff_password")
