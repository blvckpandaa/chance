from django.conf import settings
from django.db import models


class Appointment(models.Model):
    """A doctor's time slot; free while patient is empty."""

    class Status(models.TextChoices):
        FREE = "free", "Свободно"
        BOOKED = "booked", "Записана, ждёт подтверждения"
        CONFIRMED = "confirmed", "Подтверждено"
        COMPLETED = "completed", "Приём состоялся"
        NO_SHOW = "no_show", "Не пришла"
        CANCELLED = "cancelled", "Отменено"

    ACTIVE = (Status.BOOKED, Status.CONFIRMED)

    clinic = models.ForeignKey("clinics.Clinic", on_delete=models.CASCADE, related_name="slots")
    doctor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="doctor_slots"
    )
    starts_at = models.DateTimeField(db_index=True)
    duration_minutes = models.PositiveSmallIntegerField(default=20)
    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="appointments",
    )
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.FREE)
    reason = models.CharField(max_length=200, blank=True)
    followup = models.ForeignKey(
        "screening.Mammogram", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    booked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["starts_at"]
        constraints = [
            models.UniqueConstraint(fields=["doctor", "starts_at"], name="unique_doctor_slot")
        ]

    def __str__(self):
        return f"Appointment<{self.doctor_id} {self.starts_at:%Y-%m-%d %H:%M} {self.status}>"


class Reminder(models.Model):
    class Kind(models.TextChoices):
        MAMMOGRAM_DUE = "mammogram_due", "Пора на маммографию"
        DROPOUT = "dropout", "Не завершено дообследование"
        APPOINTMENT = "appointment", "Напоминание о записи"

    class Channel(models.TextChoices):
        AUTO = "auto", "Telegram, если привязан, иначе SMS"
        TELEGRAM = "telegram", "Telegram"
        SMS = "sms", "SMS"

    class Status(models.TextChoices):
        PENDING = "pending", "Ожидает"
        SENT = "sent", "Отправлено"
        FAILED = "failed", "Ошибка"
        CANCELLED = "cancelled", "Отменено"

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reminders"
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    channel = models.CharField(max_length=10, choices=Channel.choices, default=Channel.AUTO)
    scheduled_for = models.DateField(db_index=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    sent_via = models.CharField(max_length=10, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    error = models.CharField(max_length=300, blank=True)
    payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["scheduled_for"]
        indexes = [models.Index(fields=["status", "scheduled_for"])]

    def __str__(self):
        return f"Reminder<{self.patient_id} {self.kind} {self.scheduled_for} {self.status}>"
