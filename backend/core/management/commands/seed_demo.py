"""Demo data for local development: one clinic and one user per role.

With --content also fills the cabinets: patients with risk assessments, SYNTHETIC
mammogram images (drawn ellipses, not real studies), doctor reports and appointment slots.
No AI results are invented: without a trained model the AI hint stays "unavailable".
"""

import io
from datetime import date, datetime, time, timedelta

import numpy as np
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone
from PIL import Image

from accounts.models import CONSENT_VERSION, PatientProfile, User
from accounts.staff import clinic_code, issue_credentials
from care import journey
from care.models import Appointment
from clinics.models import Clinic, Doctor
from core.permissions import Role
from risk.service import assess
from screening.imaging import encrypted_file
from screening.models import AIResult, DoctorReport, Mammogram

DEMO = {
    Role.SUPERADMIN: "+998900000001",
    Role.CLINIC_ADMIN: "+998900000002",
    Role.DOCTOR: "+998900000003",
    Role.PATIENT: "+998900000004",
}


def answers(menarche=13, first_birth=24, relatives=0, biopsies=0, hyperplasia=None):
    return {
        "had_breast_cancer": False,
        "brca": "no",
        "age_menarche": menarche,
        "first_birth": "none" if first_birth is None else "age",
        "age_first_birth": first_birth,
        "relatives": relatives,
        "biopsies": biopsies,
        "hyperplasia": hyperplasia,
    }


# phone suffix, first name, last name, birth date, questionnaire, (laterality, BI-RADS or None)
PATIENTS = [
    ("04", "Дилноза", "Демо", date(1976, 3, 12), answers(12, 25, 1), ("L", 1)),
    ("11", "Мадина", "Юсупова", date(1969, 7, 2), answers(11, None, 2, 2, "yes"), ("R", 4)),
    ("12", "Гульнора", "Рахимова", date(1981, 1, 20), answers(14, 22), ("L", None)),
    ("13", "Нигора", "Ахмедова", date(1972, 9, 5), answers(12, 31, 1, 1, "no"), ("R", None)),
    ("14", "Шахноза", "Каримова", date(1985, 11, 30), answers(13, 23), None),
    ("15", "Феруза", "Назарова", date(1964, 4, 18), answers(12, 28, 0, 1, "unknown"), ("L", 0)),
]

REPORT_TEXT = {
    0: "Недостаточно данных, нужна прицельная съёмка и УЗИ.",
    1: "Патологических изменений не выявлено. Плановая маммография по графику.",
    4: "Узловое образование 9 мм в верхне-наружном квадранте. Рекомендована биопсия.",
}


def synthetic_mammogram(seed: int, laterality: str) -> bytes:
    """A breast-shaped gradient with noise. Clearly synthetic: for UI demos only."""
    rng = np.random.default_rng(seed)
    h, w = 640, 480
    yy, xx = np.mgrid[0:h, 0:w]
    cx = 0 if laterality == "L" else w
    r = ((xx - cx) / (w * 0.85)) ** 2 + ((yy - h / 2) / (h * 0.45)) ** 2
    img = np.clip(1.0 - r, 0, 1) ** 0.6 * 170
    img += rng.normal(0, 12, (h, w)) * (r < 1)
    for _ in range(25):  # fibroglandular "strands"
        y, x = rng.integers(80, h - 80), rng.integers(60, w - 60)
        img += 40 * np.exp(-(((yy - y) / 30) ** 2 + ((xx - x) / 12) ** 2)) * (r < 1)
    buf = io.BytesIO()
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(buf, format="PNG")
    return buf.getvalue()


class Command(BaseCommand):
    help = "Create demo clinic and users (dev only); --content fills the cabinets"

    def add_arguments(self, parser):
        parser.add_argument("--content", action="store_true", help="patients, studies, slots")

    def handle(self, *args, **options):
        if settings.DJANGO_ENV not in {"dev", "test"}:
            raise CommandError("seed_demo is for dev only")
        clinic, _ = Clinic.objects.get_or_create(name="Демо-клиника", defaults={"city": "Ташкент"})
        for role, phone in DEMO.items():
            user, _ = User.objects.get_or_create(phone=phone, role=role)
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
            else:
                info = f"{role:13} {clinic_code(user)} {user.login}"
                if not user.password or not user.has_usable_password():
                    info += " " + issue_credentials(user)["password"]
                self.stdout.write(info)
        if options["content"]:
            self._content(clinic, User.objects.get(phone=DEMO[Role.DOCTOR], role=Role.DOCTOR))
        self.stdout.write(
            self.style.SUCCESS("Готово. DEV_OTP_CODE действует только для пациенток.")
        )

    def _content(self, clinic, doctor):
        if Mammogram.objects.filter(clinic=clinic).exists():
            self.stdout.write("Демо-контент уже есть, пропускаю.")
            return
        today = timezone.localdate()
        for i, (suffix, first, last, born, ans, study) in enumerate(PATIENTS):
            user, _ = User.objects.get_or_create(phone=f"+9989000000{suffix}", role=Role.PATIENT)
            profile, _ = PatientProfile.objects.get_or_create(user=user)
            profile.first_name, profile.last_name, profile.birth_date = first, last, born
            profile.clinic = clinic
            profile.consent_given, profile.consent_at = True, timezone.now()
            profile.consent_version = CONSENT_VERSION
            profile.save()
            assess(user, born, today, ans)
            if not study:
                continue
            side, birads = study
            png = synthetic_mammogram(i, side)
            mammo = Mammogram.objects.create(
                patient=user, clinic=clinic, uploaded_by=doctor,
                study_date=today - timedelta(days=3 + i), laterality=side, view="MLO",
                file_format="png", file=encrypted_file(png), preview=encrypted_file(png),
                status=Mammogram.Status.AI_UNAVAILABLE,
            )  # fmt: skip
            AIResult.objects.create(
                mammogram=mammo, status=AIResult.Status.UNAVAILABLE,
                error="Модель не обучена (демо-режим)", finished_at=timezone.now(),
            )  # fmt: skip
            if birads is not None:
                report = DoctorReport.objects.create(
                    mammogram=mammo, doctor=doctor, birads=birads, text=REPORT_TEXT[birads]
                )
                Mammogram.objects.filter(pk=mammo.pk).update(status=Mammogram.Status.REPORTED)
                journey.on_report(report)

        # Slots for the next 5 working days, 9:00-12:00 every 30 minutes.
        tz = timezone.get_current_timezone()
        day, made = today, 0
        while made < 5:
            day += timedelta(days=1)
            if day.weekday() >= 5:
                continue
            made += 1
            for minutes in range(0, 180, 30):
                start = datetime.combine(day, time(9), tz) + timedelta(minutes=minutes)
                Appointment.objects.get_or_create(
                    clinic=clinic, doctor=doctor, starts_at=start, defaults={"duration_minutes": 30}
                )
        first_free = Appointment.objects.filter(doctor=doctor, status="free").order_by("starts_at")
        slot = first_free.first()
        slot.patient = User.objects.get(phone="+998900000011", role=Role.PATIENT)
        slot.followup = slot.patient.mammograms.filter(report__needs_followup=True).first()
        slot.status, slot.booked_at, slot.reason = "booked", timezone.now(), "Биопсия"
        slot.save()
        self.stdout.write(f"Демо-контент: {len(PATIENTS)} пациенток, снимки синтетические.")
