from django.contrib import admin

from .models import RiskAssessment


@admin.register(RiskAssessment)
class RiskAssessmentAdmin(admin.ModelAdmin):
    list_display = ["patient", "created_at", "age", "level", "five_year_risk", "lifetime_risk"]
    list_filter = ["level", "refer_reason"]
