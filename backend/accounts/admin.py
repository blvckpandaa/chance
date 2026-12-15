from django.contrib import admin

from .models import PatientProfile, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ["login", "phone", "role", "clinic", "language", "is_active", "date_joined"]
    list_filter = ["role", "is_active", "language"]
    search_fields = ["phone", "login"]
    exclude = ["password"]


@admin.register(PatientProfile)
class PatientProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "birth_date", "consent_given", "clinic"]
    list_filter = ["consent_given"]
