"""JWT role boundary shared by API access and token refresh."""

from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenRefreshSerializer

from core.permissions import Role


def work_account_enabled(user):
    if not user.is_active:
        return False
    if user.role == Role.SUPERADMIN:
        return user.clinic_id is None
    if not user.clinic_id or not user.clinic.is_active:
        return False
    if user.role == Role.DOCTOR:
        doctor = getattr(user, "doctor_profile", None)
        return bool(doctor and doctor.is_active and doctor.clinic_id == user.clinic_id)
    return user.role == Role.CLINIC_ADMIN


def work_session(user):
    return salted_hmac(
        "chance.work-session.v1",
        f"{user.id}:{user.role}:{user.clinic_id}:{user.password}",
        algorithm="sha256",
    ).hexdigest()


class AccountAuthentication(JWTAuthentication):
    def get_user(self, validated_token):
        user = super().get_user(validated_token)
        if validated_token.get("role") != user.role:
            raise AuthenticationFailed("session_expired")
        if user.role != Role.PATIENT and (
            not constant_time_compare(validated_token.get("work_session", ""), work_session(user))
            or not work_account_enabled(user)
        ):
            raise AuthenticationFailed("session_expired")
        return user


class AccountRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        AccountAuthentication().get_user(self.token_class(attrs["refresh"]))
        return super().validate(attrs)
