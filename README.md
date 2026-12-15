<p align="center">
  <a href="https://chance2live.uz/watch.html"><img src="docs/media/chance.jpg" width="100%" alt="Chance — скрининг рака груди. Смотреть видео от анкеты до заключения врача, 1 минута 46 секунд"></a>
</p>

<p align="center">
  <strong><a href="https://chance2live.uz/">Открыть сайт</a></strong> &nbsp;·&nbsp;
  <strong><a href="https://t.me/chance_med_bot">Telegram Mini App</a></strong> &nbsp;·&nbsp;
  <strong><a href="https://chance2live.uz/watch.html">Видео 1:46</a></strong> &nbsp;·&nbsp;
  <a href="docs/README.uz.md">Oʻzbekcha</a>
</p>

**Chance** помогает женщинам в Узбекистане пройти обследование груди. В одном кабинете можно оценить риск рака груди, выбрать время приёма, получить напоминание и прочитать заключение врача. Интерфейс доступен на русском и узбекском языках.

**Попробуйте без регистрации.** На [сайте](https://chance2live.uz/) откройте «О Chance». В примере сравните оценку риска со средним значением для возраста, выберите время приёма и посмотрите, как оно появится в напоминании. Пример не бронирует время в клинике.

## От анкеты до заключения

[**0:34 · Анкета**](https://chance2live.uz/watch.html?t=34)　 [**0:51 · Запись и результаты**](https://chance2live.uz/watch.html?t=51)　 [**1:04 · Кабинет врача**](https://chance2live.uz/watch.html?t=64)

[![Три экрана Chance. Дилноза отвечает на вопрос анкеты, видит подтверждённую запись на 17 декабря и читает заключение врача](docs/media/patient.jpg)](https://chance2live.uz/watch.html?t=51)

*Дилноза — вымышленная пациентка. В видео и на экранах использованы тестовые данные и синтетические снимки.*

Дилноза заполнила анкету и записалась в клинику на 17 декабря. После маммографии врач попросил сделать дополнительный снимок. В кабинете Дилноза видит объяснение врача и может сразу выбрать время для повторного приёма.

## Как врач узнает, что обследование завершено?

Врач видит Дилнозу в списке направлений. Даже если она уже записалась или пришла на приём, направление остаётся открытым. Его закрывает решение врача или новое исследование в той же клинике, когда врач описал все снимки и не назначил ещё одно дообследование.

[![Вкладка «Дообследование» в кабинете врача с тремя открытыми направлениями. Последнее принадлежит Дилнозе](docs/media/doctor.jpg)](https://chance2live.uz/watch.html?t=64)

[Одно правило](backend/screening/followups.py) определяет статус в кабинете пациентки, списке врача и [статистике клиники](backend/clinics/stats.py). Администратор клиники управляет врачами и видит показатели своего учреждения. Администратор платформы добавляет клиники и видит сводные данные.

## Что работает в MVP

- **Вход через Telegram.** Сайт и Mini App используют один аккаунт. При первом входе нужно подтвердить свой номер +998. Напоминания в Telegram включаются отдельно в профиле.
- **Оценка риска.** Модель Gail (NCI BCRAT) рассчитывает риск на пять лет и до 90 лет. [Тесты](backend/risk/tests/test_gail.py) сверяют расчёт с [14 примерами NCI](backend/risk/tests/bcrat_reference.csv). В основе лежат данные США. Для женщин Узбекистана модель пока не валидирована.
- **Работа со снимками.** Врач загружает DICOM, PNG или JPEG, указывает категорию BI-RADS и пишет заключение. В [сервисе анализа снимков](ml/README.md) ещё нет обученной модели. В рабочей версии подсказки ИИ отключены.

**Chance не ставит диагноз. Заключение даёт врач.**

## Как устроен проект

[![Статус автоматических проверок](https://github.com/blvckpandaa/chance/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/blvckpandaa/chance/actions/workflows/ci.yml)

| Компонент | Что посмотреть в коде |
| --- | --- |
| [React и TypeScript](frontend/src) | [Маршруты четырёх ролей](frontend/src/App.tsx) и [переводы](frontend/src/locales) |
| [Django REST Framework](backend) | [Вход через Telegram](backend/accounts/telegram_login.py), [анкета](backend/risk/service.py) и [дообследования](backend/care/tests/test_appointments.py) |
| [PostgreSQL, Redis и Celery](docker-compose.yml) | [Запись на приём и напоминания](backend/care) |
| [FastAPI и PyTorch](ml) | [Подготовка снимков](ml/app/preprocess.py) и [обучение модели](ml/train) |
| [Защита данных](docs/DEVELOPMENT.md#защита-данных) | [Журнал доступа](backend/audit) и [резервные копии](deploy/backup.sh) |

### Локальный запуск

Для знакомства с проектом достаточно Docker Compose v2. Запустите из корня репозитория.

```sh
docker compose up -d --build frontend worker beat
```

Когда [API](http://localhost:8000/api/health/) ответит `ok`, создайте вымышленную клинику **только в локальной базе**.

```sh
docker compose exec backend python manage.py seed_demo --content
```

Откройте [localhost:8080](http://localhost:8080) в двух профилях браузера. Войдите как пациентка и как врач с [тестовыми номерами](docs/DEVELOPMENT.md#тестовые-аккаунты), выберите время и найдите эту запись в расписании врача.

[Руководство разработчика](docs/DEVELOPMENT.md) · [Проверки](docs/DEVELOPMENT.md#проверки) · [Продукт](docs/PRODUCT.md) · [Дизайн](docs/DESIGN.md)
