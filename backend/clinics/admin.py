from django.contrib import admin

from .models import Clinic, Doctor


@admin.register(Clinic)
class ClinicAdmin(admin.ModelAdmin):
    list_display = ["name", "city", "is_active"]
    search_fields = ["name", "city"]


@admin.register(Doctor)
class DoctorAdmin(admin.ModelAdmin):
    list_display = ["full_name", "clinic", "specialty", "is_active"]
    list_filter = ["clinic", "is_active"]
