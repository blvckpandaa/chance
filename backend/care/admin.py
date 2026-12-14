from django.contrib import admin

from .models import Reminder


@admin.register(Reminder)
class ReminderAdmin(admin.ModelAdmin):
    list_display = ["patient", "kind", "scheduled_for", "status", "sent_via", "attempts"]
    list_filter = ["kind", "status", "sent_via"]
