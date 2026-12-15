import secrets

from django.conf import settings
from django.db import models

from core.regions import REGIONS


def new_clinic_code():
    return "C" + "".join(secrets.choice("23456789ABCDEFGHJKLMNPQRSTUVWXYZ") for _ in range(7))


class Clinic(models.Model):
    code = models.CharField(max_length=16, unique=True, default=new_clinic_code, editable=False)
    name = models.CharField(max_length=200)
    city = models.CharField(max_length=100, blank=True)
    region = models.CharField(max_length=2, choices=REGIONS, blank=True, db_default="")
    address = models.CharField(max_length=300, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Doctor(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="doctor_profile"
    )
    clinic = models.ForeignKey(Clinic, on_delete=models.PROTECT, related_name="doctors")
    full_name = models.CharField(max_length=200)
    specialty = models.CharField(max_length=100, default="маммолог")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.full_name} ({self.clinic})"
