from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('clinics', '0002_clinic_code'),
    ]

    operations = [
        migrations.AddField(
            model_name='clinic',
            name='region',
            field=models.CharField(blank=True, db_default='', choices=[('AN', 'Андижанская область'), ('BU', 'Бухарская область'), ('JI', 'Джизакская область'), ('QA', 'Кашкадарьинская область'), ('NW', 'Навоийская область'), ('NG', 'Наманганская область'), ('QR', 'Республика Каракалпакстан'), ('SA', 'Самаркандская область'), ('SU', 'Сурхандарьинская область'), ('SI', 'Сырдарьинская область'), ('TK', 'Ташкент'), ('TO', 'Ташкентская область'), ('FA', 'Ферганская область'), ('XO', 'Хорезмская область')], max_length=2),
        ),
    ]
