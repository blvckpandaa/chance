from django.utils import timezone
from rest_framework import serializers

from accounts.serializers import PhoneField

from .imaging import MAX_UPLOAD
from .models import AIResult, DoctorReport, Mammogram


class AIResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIResult
        fields = ["status", "probability", "label", "threshold", "model_version", "error",
                  "finished_at"]  # fmt: skip


class DoctorReportSerializer(serializers.ModelSerializer):
    doctor_name = serializers.SerializerMethodField()

    class Meta:
        model = DoctorReport
        fields = ["birads", "agrees_with_ai", "text", "needs_followup", "doctor_name",
                  "created_at", "updated_at"]  # fmt: skip
        read_only_fields = ["needs_followup", "doctor_name", "created_at", "updated_at"]

    def get_doctor_name(self, obj):
        profile = getattr(obj.doctor, "doctor_profile", None)
        return profile.full_name if profile else ""

    def validate(self, data):
        mammo = self.context["mammogram"]
        ai = getattr(mammo, "ai_result", None)
        has_hint = bool(ai and ai.status == AIResult.Status.DONE)
        if has_hint and data.get("agrees_with_ai") is None:
            raise serializers.ValidationError(
                {"agrees_with_ai": "Отметьте, согласны ли вы с подсказкой AI"}
            )
        if not has_hint:
            data["agrees_with_ai"] = None
        return data


class PatientBriefSerializer(serializers.Serializer):
    id = serializers.IntegerField(source="user.id")
    phone = serializers.CharField(source="user.phone")
    full_name = serializers.CharField()
    birth_date = serializers.DateField()
    journey_stage = serializers.CharField(read_only=True)


class MammogramSerializer(serializers.ModelSerializer):
    patient = PatientBriefSerializer(source="patient.patient_profile", read_only=True)
    ai_result = AIResultSerializer(read_only=True)
    report = DoctorReportSerializer(read_only=True)

    class Meta:
        model = Mammogram
        fields = ["id", "patient", "study_date", "laterality", "view", "file_format", "status",
                  "created_at", "ai_result", "report"]  # fmt: skip


class MammogramUploadSerializer(serializers.Serializer):
    patient_phone = PhoneField()
    study_date = serializers.DateField()
    laterality = serializers.ChoiceField(Mammogram.Laterality.choices)
    view = serializers.ChoiceField(Mammogram.View.choices, default=Mammogram.View.OTHER)
    file = serializers.FileField()

    def validate_study_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("Дата исследования в будущем")
        return value

    def validate_file(self, f):
        if f.size > MAX_UPLOAD:
            raise serializers.ValidationError("Файл больше 100 МБ")
        return f


class PatientMammogramSerializer(serializers.ModelSerializer):
    """What the patient sees: the doctor's conclusion only, no AI probability."""

    report = DoctorReportSerializer(read_only=True)
    followup_open = serializers.SerializerMethodField()

    def get_followup_open(self, obj):
        return obj.pk in self.context["open_ids"]

    class Meta:
        model = Mammogram
        fields = ["id", "clinic", "study_date", "laterality", "view", "report", "followup_open"]
