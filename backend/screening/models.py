import uuid

from django.conf import settings
from django.db import models

from accounts.models import JourneyStage
from core.fields import EncryptedTextField


def encrypted_path(_instance, _filename):
    return f"mammograms/{uuid.uuid4().hex}.enc"


class Mammogram(models.Model):
    """One uploaded image. Files are stored encrypted (see core.crypto)."""

    class Status(models.TextChoices):
        UPLOADED = "uploaded", "Загружен"
        ANALYZING = "analyzing", "AI анализирует"
        ANALYZED = "analyzed", "AI-подсказка готова"
        AI_UNAVAILABLE = "ai_unavailable", "AI недоступен"
        REPORTED = "reported", "Есть заключение врача"

    class Laterality(models.TextChoices):
        LEFT = "L", "Левая"
        RIGHT = "R", "Правая"

    class View(models.TextChoices):
        CC = "CC", "CC"
        MLO = "MLO", "MLO"
        OTHER = "OTHER", "Другая"

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="mammograms"
    )
    clinic = models.ForeignKey("clinics.Clinic", on_delete=models.PROTECT, related_name="+")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="uploaded_mammograms"
    )
    study_date = models.DateField()
    laterality = models.CharField(max_length=1, choices=Laterality.choices)
    view = models.CharField(max_length=5, choices=View.choices, default=View.OTHER)
    file_format = models.CharField(max_length=5)  # dicom | png | jpg
    file = models.FileField(upload_to=encrypted_path)
    preview = models.FileField(upload_to=encrypted_path)
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.UPLOADED)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Mammogram<{self.pk} {self.laterality}-{self.view} {self.study_date}>"


class AIResult(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "В очереди"
        DONE = "done", "Готово"
        ERROR = "error", "Ошибка"
        UNAVAILABLE = "unavailable", "Модель недоступна"

    mammogram = models.OneToOneField(Mammogram, on_delete=models.CASCADE, related_name="ai_result")
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    probability = models.FloatField(null=True, blank=True)
    label = models.CharField(max_length=12, blank=True)  # suspicious | normal
    threshold = models.FloatField(null=True, blank=True)
    model_version = models.CharField(max_length=80, blank=True)
    image = models.FileField(upload_to=encrypted_path, blank=True)  # preprocessed, as AI saw it
    overlay = models.FileField(upload_to=encrypted_path, blank=True)  # Grad-CAM over the image
    error = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"AIResult<{self.mammogram_id} {self.status} {self.label}>"


class DoctorReport(models.Model):
    """The doctor's conclusion. This, not the AI hint, is what the patient sees."""

    class BiRads(models.IntegerChoices):
        INCOMPLETE = 0, "0 — нужна дополнительная визуализация"
        NEGATIVE = 1, "1 — норма"
        BENIGN = 2, "2 — доброкачественные изменения"
        PROBABLY_BENIGN = 3, "3 — вероятно доброкачественные, контроль через 6 мес."
        SUSPICIOUS = 4, "4 — подозрение на злокачественность, биопсия"
        HIGHLY_SUSPICIOUS = 5, "5 — высокая вероятность злокачественности, биопсия"
        PROVEN = 6, "6 — подтверждённый рак"

    FOLLOWUP_BIRADS = {0, 3, 4, 5}

    mammogram = models.OneToOneField(Mammogram, on_delete=models.CASCADE, related_name="report")
    doctor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="reports"
    )
    birads = models.PositiveSmallIntegerField(choices=BiRads.choices)
    agrees_with_ai = models.BooleanField(null=True, blank=True)  # None: no AI hint was available
    text = EncryptedTextField()
    needs_followup = models.BooleanField(default=False)
    # Explicit decision by the doctor for this study, separate from the BI-RADS result.
    stage_decision = models.CharField(max_length=12, choices=JourneyStage.choices, blank=True)
    stage_decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"DoctorReport<{self.mammogram_id} BI-RADS {self.birads}>"

    def save(self, *args, **kwargs):
        self.needs_followup = self.birads in self.FOLLOWUP_BIRADS
        super().save(*args, **kwargs)
