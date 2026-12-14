from django.contrib import admin

from .models import AIResult, DoctorReport, Mammogram


@admin.register(Mammogram)
class MammogramAdmin(admin.ModelAdmin):
    list_display = ["id", "patient", "clinic", "study_date", "laterality", "view", "status"]
    list_filter = ["status", "clinic"]
    exclude = ["file", "preview"]


@admin.register(AIResult)
class AIResultAdmin(admin.ModelAdmin):
    list_display = ["mammogram", "status", "label", "probability", "model_version"]
    exclude = ["image", "overlay"]


@admin.register(DoctorReport)
class DoctorReportAdmin(admin.ModelAdmin):
    list_display = ["mammogram", "doctor", "birads", "agrees_with_ai", "needs_followup"]
    list_filter = ["birads", "agrees_with_ai", "needs_followup"]
