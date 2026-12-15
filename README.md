# chance: скрининг рака груди

Веб-платформа: женщина оценивает риск рака груди (модель Gail / NCI BCRAT) и получает
напоминания о маммографии; врач загружает снимок и получает подсказку AI.
**Платформа не ставит диагноз: итоговое заключение всегда даёт врач.**

Роли: пациентка, врач, администратор клиники, суперадмин. Языки: узбекский, русский.

## Структура

| Папка | Что внутри |
|---|---|
| `backend/` | Django + DRF, JWT, Celery (напоминания, вызов ML), PostgreSQL, Redis |
| `frontend/` | React + Vite + TypeScript, i18n uz/ru, адаптивная вёрстка |
| `ml/` | FastAPI-сервис инференса, предобработка DICOM, ResNet, Grad-CAM, обучение и метрики |
| `deploy/` | резервные копии и восстановление базы |
| `docs/` | `PRODUCT.md` (для кого продукт и его принципы), `DESIGN.md` (дизайн-система) |
| `docker-compose.yml` | весь стек одной командой |
| `.github/workflows/ci.yml` | линтеры и тесты для всех трёх частей |

**Бэкенд** — по одному Django-приложению на область:

```
backend/
  config/      настройки, URL, Celery
  core/        общее: шифрование полей, права, health, команда seed_demo
  accounts/    вход по SMS, роли, профиль пациентки
  clinics/     клиники, врачи, статистика
  risk/        модель Gail и анкета
  screening/   снимки, подсказка AI, заключения врача
  care/        график маммографий, напоминания, запись, этапы пути
  audit/       журнал доступа
```

**Фронтенд:**

```
frontend/src/
  main.tsx, App.tsx   вход и маршруты по ролям
  lib/                API, вход, i18n, форматирование дат и чисел, общие типы
  components/         логотип, иконки и оболочка персонала
  pages/Login.tsx     вход
  pages/patient/      кабинет пациентки
  pages/doctor/       кабинет врача
  pages/clinic/       кабинет клиники и суперадмина
  locales/            тексты ru и uz
  styles/             стили: base → components → patient → staff → responsive
  test/               настройка и помощники для тестов
```

## Запуск одной командой

Для локального запуска Docker Compose автоматически подключает `docker-compose.override.yml`.
В этом файле настроены порты разработки и отдельный профиль резервного копирования.

```
cp .env.example .env      # необязательно: без .env работают значения для разработки
docker compose up --build
```

- сайт: http://localhost:8080
- API: http://localhost:8000/api/health/
- ML: http://localhost:8001/health

В dev-режиме SMS не отправляются: код пишется в лог бэкенда, а при `DJANGO_DEBUG=1`
подходит фиксированный `DEV_OTP_CODE` (по умолчанию `111111`).

Для staging используйте `docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging up -d --build`.
В этой конфигурации наружу выведен только веб-интерфейс на `127.0.0.1:8080`. Внешний прокси на том же хосте должен перезаписывать `X-Forwarded-Proto` фактической схемой подключения и передавать исходный Host. Задайте домен в `DJANGO_ALLOWED_HOSTS` и адрес сайта в `SITE_URL`.

Кабинет суперадминистратора доступен по пути `/admin`, служебная панель Django по `/django-admin/`. При обновлении без Docker выполните `python manage.py migrate` в каталоге `backend` до запуска новой версии API.

## Telegram и рабочее окружение

Сайт и Mini App используют общую базу аккаунтов. Первый вход требует подтверждения собственного контакта +998 в личном чате с ботом. На сайте одноразовый код связан с запросом в браузере. В Mini App сервер проверяет подпись и время запуска. Запрос действует пять минут. Подписка на уведомления включается отдельно в профиле.

Рабочее окружение использует каталог `/opt/chance/src` и закрытый файл `/opt/chance/.env.prod` с правами 600. Задайте случайные секреты Django, Fernet, БД и бэкапов, `SITE_URL` с HTTPS, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `TELEGRAM_BOT_USERNAME` без @, `TELEGRAM_BOT_TOKEN` и случайный `TELEGRAM_WEBHOOK_SECRET`. Храните ключи восстановления отдельно от сервера. Для рабочей БД не запускайте `seed_demo`. При отсутствии реквизитов Eskiz доступен только Telegram. Для ML нужны проверенные веса и отдельный профиль `ml`.

```sh
cd /opt/chance/src
chance_compose() {
  docker compose -p chance --env-file ../.env.prod -f docker-compose.yml -f docker-compose.prod.yml "$@"
}
chance_compose config -q
chance_compose build backend frontend backup
chance_compose up -d --no-build --wait --wait-timeout 175
chance_compose exec -T backend python manage.py configure_telegram
```

Прокси подключается к изолированной сети `chance_edge` и видит только `chance-ui:8080`. Если контейнер общего прокси пересоздан, проверьте его подключение к сети. В конфигурацию HTTP включается отдельная маска `/etc/letsencrypt/chance/sites/*.conf`. В каталоге размещены `http.conf` из `deploy/chance-edge.conf` и два файла по имени доменов. До выдачи сертификата каждый из них отклоняет TLS для своего домена. Входной прокси перезаписывает заголовки Host, X-Forwarded-For и X-Forwarded-Proto.

Для проверки пути ACME задайте `CHANCE_PROXY` именем контейнера и выполните `bash deploy/chance-tls.sh chance2live.uz --local-check`. После появления DNS тот же скрипт без флага получает или обновляет сертификат. Для `api.chance2live.uz` используется отдельный вызов. Сертификаты Chance хранятся в собственном каталоге. Для автоматического продления запускайте скрипт по расписанию. Когда публичный HTTPS открывается, команда `chance_compose exec -T backend python manage.py configure_telegram --apply` проверяет доступность сервиса, задаёт вебхук и меню и подтверждает результат в Telegram.

## Разработка без Docker

```
cd backend
python -m venv .venv && .venv\Scripts\activate      # Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate && python manage.py runserver   # SQLite, если DATABASE_URL не задан

cd frontend
npm install && npm run dev        # http://localhost:5173, /api проксируется на :8000

cd ml
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn app.main:app --port 8001
```

## Проверки

```
cd backend  && ruff check . && ruff format --check . && pytest
cd frontend && npm run lint && npm test
cd ml       && ruff check . && pytest
```

## Демо-данные

```
cd backend && python manage.py migrate && python manage.py seed_demo
```

Создаёт демо-клинику и по аккаунту на каждую роль: суперадмин `+998900000001`,
админ клиники `…02`, врач `…03`, пациентка `…04`. В dev-режиме код входа — `DEV_OTP_CODE`.

`seed_demo --content` дополнительно заполняет кабинеты: 6 пациенток с оценкой риска,
снимки, заключения и слоты записи. Снимки **синтетические** (нарисованы программой),
результатов AI нет: без обученной модели подсказка показывается как «AI недоступен».

Для демонстрационной базы задайте `VITE_DEMO=1` при запуске или сборке фронтенда.
В кабинетах появится пометка о вымышленных данных. По умолчанию пометка скрыта.

Без Docker (SQLite, задачи Celery выполняются сразу):

```
cd backend
set DJANGO_ENV=dev& set DEV_OTP_CODE=111111& set CELERY_TASK_ALWAYS_EAGER=1
python manage.py migrate && python manage.py seed_demo --content
python manage.py runserver
cd ..\frontend && set VITE_DEMO=1& npm run dev      # http://localhost:5173
```

## Безопасность (этап 8)

- **Шифрование.** Имя и фамилия пациентки, текст заключения врача, файлы снимков, превью и
  heatmap хранятся зашифрованными (Fernet, ключ `FIELD_ENCRYPTION_KEY`). Без ключа staging
  и prod не стартуют. Потеря ключа = потеря данных: храните его вне сервера.
- **Журнал доступа** (`audit.AuditLog`, только дозапись): каждый авторизованный API-запрос,
  входы и неудачные попытки, а также просмотр снимков и заключения с указанием пациентки.
  Смотреть: Django admin → «Журнал доступа».
- **Обезличивание перед AI.** Из DICOM удаляются идентифицирующие теги, private-теги и
  overlay, UID заменяются; у PNG/JPG вырезаются метаданные. Текст, вшитый в пиксели, не
  удаляется: ML-сервис снимки не хранит.
- **Бэкапы.** Сервис `backup` (на staging включён) раз в сутки делает дамп БД и медиа,
  шифрует их AES-256 (`BACKUP_PASSPHRASE`), полностью проверяет оба архива перед публикацией и хранит
  `BACKUP_KEEP_DAYS` дней. Восстановление описано в `deploy/restore.sh`. Копируйте
  `backups/` на отдельный сервер, тоже в Узбекистане.
- **Sentry** включается через `SENTRY_DSN`. Телефоны, тела запросов, cookies и данные
  пользователя вырезаются из событий до отправки (`core/sentry.py`).
- **HTTPS** на staging и prod: редирект, HSTS, secure-cookies, заголовки CSP и
  X-Frame-Options в nginx. TLS терминируется на внешнем прокси или балансировщике.
- **Хранение в Узбекистане.** По закону о персональных данных БД, медиа и бэкапы должны
  лежать на серверах в Узбекистане. Внешние сервисы получают: Eskiz — телефон и текст SMS,
  Telegram — текст напоминания, Sentry — обезличенные ошибки. Sentry держите self-hosted
  в Узбекистане или не включайте его в prod.
- **Ограничения MVP.** JWT хранится в localStorage (риск при XSS, его снижает CSP);
  телефон хранится открыто, потому что по нему идёт вход.

## Секреты

Ключи Eskiz, Telegram, Sentry и ключ шифрования задаются только через переменные окружения
(см. `.env.example`). Пустое значение включает заглушку: сообщения пишутся в лог.
