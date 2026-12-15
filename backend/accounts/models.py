import hashlib
import hmac
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.validators import RegexValidator
from django.db import models
from django.utils import timezone

from core.fields import EncryptedTextField
from core.permissions import Role
from core.regions import REGIONS

phone_validator = RegexValidator(r"^\+998\d{9}$", "Номер в формате +998XXXXXXXXX")

CONSENT_VERSION = "2026-01"


def new_login():
    return "".join(secrets.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(10))


class Language(models.TextChoices):
    UZ = "uz", "Oʻzbekcha"
    RU = "ru", "Русский"


class JourneyStage(models.TextChoices):
    """Patient path: screening -> additional examination -> diagnosis -> treatment."""

    SCREENING = "screening", "Скрининг"
    FOLLOWUP = "followup", "Дообследование"
    DIAGNOSIS = "diagnosis", "Диагноз"
    TREATMENT = "treatment", "Лечение"


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, phone, role=Role.PATIENT, password=None, **extra):
        if not phone:
            raise ValueError("phone is required")
        if "login" in extra:
            extra["login"] = extra["login"].strip().lower()
        user = self.model(phone=phone, role=role, **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, phone, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        return self.create_user(phone, role=Role.SUPERADMIN, password=password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    """Patient and work identities have separate IDs, even for the same phone."""

    login = models.CharField(max_length=32, default=new_login, unique=True)
    phone = models.CharField(max_length=13, validators=[phone_validator])
    role = models.CharField(max_length=20, choices=Role.CHOICES, default=Role.PATIENT)
    language = models.CharField(max_length=2, choices=Language.choices, default=Language.RU)
    clinic = models.ForeignKey(
        "clinics.Clinic", null=True, blank=True, on_delete=models.SET_NULL, related_name="staff"
    )
    # Verified sign-in identity is distinct from the optional reminder destination.
    telegram_user_id = models.PositiveBigIntegerField(null=True, blank=True, unique=True)
    telegram_chat_id = models.CharField(max_length=32, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "login"
    REQUIRED_FIELDS = ["phone"]

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["phone", "role"], name="unique_phone_per_role"),
        ]

    def __str__(self):
        return f"{self.phone} ({self.role})"


class PatientProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="patient_profile")
    first_name = EncryptedTextField(blank=True)
    last_name = EncryptedTextField(blank=True)
    birth_date = models.DateField(null=True, blank=True)
    region = models.CharField(max_length=2, choices=REGIONS, blank=True, db_default="")
    clinic = models.ForeignKey(
        "clinics.Clinic", null=True, blank=True, on_delete=models.SET_NULL, related_name="patients"
    )
    last_mammogram_date = models.DateField(null=True, blank=True)  # reported by the patient
    journey_stage = models.CharField(
        max_length=12, choices=JourneyStage.choices, default=JourneyStage.SCREENING
    )
    journey_updated_at = models.DateTimeField(default=timezone.now)
    consent_given = models.BooleanField(default=False)
    consent_at = models.DateTimeField(null=True, blank=True)
    consent_version = models.CharField(max_length=16, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"PatientProfile<{self.user_id}>"

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    def age_on(self, day) -> int | None:
        if not self.birth_date:
            return None
        b = self.birth_date
        return day.year - b.year - ((day.month, day.day) < (b.month, b.day))


class OTPCode(models.Model):
    TTL = timedelta(minutes=5)
    MAX_ATTEMPTS = 5

    phone = models.CharField(max_length=13, db_index=True)
    code_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)

    def __str__(self):
        return f"OTP<{self.phone}>"

    @staticmethod
    def hash_code(phone: str, code: str) -> str:
        key = settings.SECRET_KEY.encode()
        return hmac.new(key, f"{phone}:{code}".encode(), hashlib.sha256).hexdigest()

    @classmethod
    def issue(cls, phone: str) -> tuple["OTPCode", str]:
        cls.objects.filter(phone=phone, used=False).update(used=True)
        code = f"{secrets.randbelow(10**6):06d}"
        return cls.objects.create(phone=phone, code_hash=cls.hash_code(phone, code)), code

    @property
    def expired(self) -> bool:
        return timezone.now() - self.created_at > self.TTL

    def verify(self, code: str) -> bool:
        if self.used or self.expired or self.attempts >= self.MAX_ATTEMPTS:
            return False
        self.attempts += 1
        ok = hmac.compare_digest(self.code_hash, self.hash_code(self.phone, code))
        if ok:
            self.used = True
        self.save(update_fields=["attempts", "used"])
        return ok
