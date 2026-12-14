from django.conf import settings
from django.db import models


class RiskAssessment(models.Model):
    class Level(models.TextChoices):
        LOW = "low", "Низкий"
        MEDIUM = "medium", "Средний"
        HIGH = "high", "Высокий"
        REFER = "refer", "Обратитесь к врачу"

    class ReferReason(models.TextChoices):
        UNDER_35 = "under_35", "Младше 35 лет"
        OVER_90 = "over_90", "90 лет и старше"
        HISTORY = "history", "Рак груди или облучение груди в анамнезе"
        BRCA = "brca", "Мутация BRCA или наследственный синдром"

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="risk_assessments"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    age = models.PositiveSmallIntegerField()
    answers = models.JSONField()
    level = models.CharField(max_length=10, choices=Level.choices)
    refer_reason = models.CharField(max_length=10, choices=ReferReason.choices, blank=True)
    five_year_risk = models.FloatField(null=True, blank=True)  # percent
    lifetime_risk = models.FloatField(null=True, blank=True)  # percent, to age 90
    avg_five_year_risk = models.FloatField(null=True, blank=True)
    avg_lifetime_risk = models.FloatField(null=True, blank=True)
    recommendation = models.CharField(max_length=30)
    interval_months = models.PositiveSmallIntegerField(null=True, blank=True)
    model_version = models.CharField(max_length=40, default="BCRAT-white-1983-87")

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Risk<{self.patient_id} {self.level} {self.created_at:%Y-%m-%d}>"
