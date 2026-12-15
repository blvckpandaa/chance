"""Keep staff IDs and assignments. Only verified Telegram identities move to personal accounts."""

from django.contrib.auth.hashers import make_password
from django.db import migrations


def separate_identities(apps, schema_editor):
    db = schema_editor.connection.alias
    users = apps.get_model("accounts", "User").objects.using(db)
    profiles = apps.get_model("accounts", "PatientProfile").objects.using(db)
    staff = users.exclude(role="patient").exclude(telegram_user_id=None)
    for employee in staff.iterator():
        uid = employee.telegram_user_id
        users.filter(pk=employee.pk).update(telegram_user_id=None)
        patient, _ = users.get_or_create(
            role="patient",
            phone=employee.phone,
            defaults={"language": employee.language, "password": make_password(None)},
        )
        if patient.telegram_user_id not in (None, uid):
            raise ValueError("Conflicting verified Telegram identities")
        users.filter(pk=patient.pk).update(telegram_user_id=uid)
        profiles.get_or_create(user_id=patient.pk)


class Migration(migrations.Migration):
    dependencies = [("accounts", "0006_user_login_alter_user_phone_and_more")]
    operations = [migrations.RunPython(separate_identities)]
