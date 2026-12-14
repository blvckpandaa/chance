"""Demo data for local development: one clinic and one user per role."""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from accounts.models import PatientProfile, User
from clinics.models import Clinic, Doctor
from core.permissions import Role

DEMO = {
    Role.SUPERADMIN: "+998900000001",
    Role.CLINIC_ADMIN: "+998900000002",
    Role.DOCTOR: "+998900000003",
    Role.PATIENT: "+998900000004",
}


class Command(BaseCommand):
    help = "Create demo clinic and users (dev only)"

    def handle(self, *args, **options):
        if settings.DJANGO_ENV not in {"dev", "test"}:
            raise CommandError("seed_demo is for dev only")
        clinic, _ = Clinic.objects.get_or_create(name="Демо-клиника", defaults={"city": "Ташкент"})
        for role, phone in DEMO.items():
            user, _ = User.objects.get_or_create(phone=phone, defaults={"role": role})
            if role in (Role.DOCTOR, Role.CLINIC_ADMIN):
                user.clinic = clinic
                user.save(update_fields=["clinic"])
            if role == Role.SUPERADMIN:
                user.is_staff = user.is_superuser = True
                user.save(update_fields=["is_staff", "is_superuser"])
            if role == Role.DOCTOR:
                Doctor.objects.get_or_create(
                    user=user, defaults={"clinic": clinic, "full_name": "Доктор Демо"}
                )
            if role == Role.PATIENT:
                PatientProfile.objects.get_or_create(user=user, defaults={"clinic": clinic})
            self.stdout.write(f"{role:13} {phone}")
        self.stdout.write(self.style.SUCCESS("Готово. В dev-режиме код входа: DEV_OTP_CODE"))
