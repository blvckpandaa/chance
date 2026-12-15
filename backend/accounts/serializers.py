from django.utils import timezone
from rest_framework import serializers

from .models import CONSENT_VERSION, Language, PatientProfile, User, phone_validator


def normalize_phone(raw: str) -> str:
    digits = "".join(ch for ch in raw if ch.isdigit())
    if len(digits) == 9:
        digits = "998" + digits
    return "+" + digits


class PhoneField(serializers.CharField):
    def to_internal_value(self, data):
        value = normalize_phone(super().to_internal_value(data))
        phone_validator(value)
        return value


class OTPRequestSerializer(serializers.Serializer):
    phone = PhoneField()
    language = serializers.ChoiceField(choices=Language.choices, required=False)


class OTPVerifySerializer(OTPRequestSerializer):
    code = serializers.RegexField(r"^\d{6}$")


class PatientProfileSerializer(serializers.ModelSerializer):
    age = serializers.SerializerMethodField()

    class Meta:
        model = PatientProfile
        fields = [
            "first_name",
            "last_name",
            "birth_date",
            "region",
            "age",
            "consent_given",
            "consent_at",
            "consent_version",
            "journey_stage",
        ]
        read_only_fields = ["consent_at", "consent_version", "journey_stage"]

    def get_age(self, obj):
        return obj.age_on(timezone.localdate())

    def validate_birth_date(self, value):
        if value and value > timezone.localdate():
            raise serializers.ValidationError("Дата рождения в будущем")
        if value and value.year < 1900:
            raise serializers.ValidationError("Некорректная дата рождения")
        return value

    def update(self, instance, validated_data):
        consent = validated_data.get("consent_given")
        if consent and not instance.consent_given:
            instance.consent_at = timezone.now()
            instance.consent_version = CONSENT_VERSION
        if consent is False:
            instance.consent_at = None
            instance.consent_version = ""
        return super().update(instance, validated_data)


class UserSerializer(serializers.ModelSerializer):
    profile = serializers.SerializerMethodField()
    clinic_name = serializers.CharField(source="clinic.name", default=None, read_only=True)

    class Meta:
        model = User
        fields = ["id", "phone", "role", "language", "clinic", "clinic_name", "profile"]
        read_only_fields = ["id", "phone", "role", "clinic"]

    def get_profile(self, obj):
        profile = getattr(obj, "patient_profile", None)
        return PatientProfileSerializer(profile).data if profile else None
