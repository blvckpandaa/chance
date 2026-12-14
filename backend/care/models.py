from django.conf import settings
from django.db import models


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
