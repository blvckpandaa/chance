[← Chance](../README.md) · [Продукт](PRODUCT.md) · [Дизайн](DESIGN.md) · [ML](../ml/README.md)

# Разработка и развёртывание Chance

Для знакомства с четырьмя кабинетами достаточно Docker Compose. Для работы над интерфейсом удобно запустить Vite отдельно. Рабочий бот, SMS-провайдер и обученная модель для локальной проверки не нужны.

| Задача | Разделы |
| --- | --- |
| Посмотреть приложение | [Локальный запуск](#локальный-запуск) · [Тестовые аккаунты](#тестовые-аккаунты) · [Диагностика](#диагностика) |
| Работать с кодом | [Без Docker](#без-docker) · [Карта кода](#карта-кода) · [Проверки](#проверки) · [Модель и снимки](#модель-и-снимки) |
| Подготовить сервер | [Telegram](#telegram) · [Развёртывание](#развёртывание) · [Защита данных](#защита-данных) · [Резервные копии](#резервные-копии) |

## Видеообзор

[Плеер](https://chance2live.uz/watch.html) собирается отдельной страницей Vite из [watch.html](../frontend/watch.html). Главная страница и кабинеты не запрашивают видео. Для проверки запустите фронтенд и откройте `/watch.html` или `/watch.html?lang=uz&t=65`. Параметр `t` задаёт начало главы в секундах.

При замене [ролика](../frontend/public/chance.mp4) сверьте длительность, [главы](../frontend/src/watch.ts), обе дорожки субтитров ([RU](../frontend/public/chance.ru.vtt), [UZ](../frontend/public/chance.uz.vtt)) и ссылки в README. Проверьте перемотку по HTTPS и тип ответа `text/vtt` для субтитров.

## Локальный запуск

Выполните команды в корне репозитория на компьютере с Docker и Compose v2. Для первого запуска подходят значения по умолчанию. Если нужны свои настройки, скопируйте [`.env.example`](../.env.example) в `.env` до запуска. Оставьте поля Eskiz и Telegram пустыми, чтобы тестовые действия не отправляли сообщения.

```sh
docker compose config -q
docker compose up -d --build
docker compose ps
```

Compose автоматически подключает [локальные порты](../docker-compose.override.yml). При первом старте Django применяет миграции и собирает статические файлы. Дождитесь ответа API.

| Сервис | Адрес | Признак готовности |
| --- | --- | --- |
| React через Nginx | [localhost:8080](http://localhost:8080) | Главная страница с выбором действия |
| Django REST Framework | [localhost:8000/api/health/](http://localhost:8000/api/health/) | `{"status":"ok","env":"dev"}` |
| FastAPI | [localhost:8001/health](http://localhost:8001/health) | Без весов ожидается `"model_loaded": false` |

Для запуска без сборки PyTorch укажите сервисы явно — `docker compose up -d --build frontend worker beat`. Compose также запустит API, PostgreSQL и Redis. Для проверки обработки новых снимков запустите и сервис `ml`.

Остановить окружение с сохранением томов можно командой `docker compose down`. Порты разработки и тестовый вход предназначены для изолированной локальной среды.

## Тестовые аккаунты

После миграций заполните тестовыми данными только локальную базу.

```sh
docker compose exec backend python manage.py seed_demo --content
```

Откройте [вход](http://localhost:8080/login), введите номер, запросите код и укажите `111111`. Это значение `DEV_OTP_CODE` в локальном Compose. Фиксированный код действует только с `DJANGO_ENV=dev` и `DJANGO_DEBUG=1`. Без реквизитов Eskiz в dev одноразовый код также появится в журнале API.

| Роль | Тестовый номер | Что проверить |
| --- | --- | --- |
| Пациентка | `+998900000004` | План, оценка риска, запись и заключение в `/patient` |
| Врач | `+998900000003` | Список исследований, дообследования и расписание в `/doctor` |
| Администратор клиники | `+998900000002` | Врачи и статистика клиники в `/clinic` |
| Суперадминистратор | `+998900000001` | Клиники, администраторы и общая статистика в `/admin` |

Чтобы проследить одну запись с двух сторон, войдите как пациентка и выберите время. В другом профиле браузера войдите как врач и найдите приём в расписании.

[`seed_demo`](../backend/core/management/commands/seed_demo.py) без флага создаёт клинику и четыре аккаунта. С `--content` в базе будет шесть вымышленных пациенток с анкетами, синтетические снимки, заключения и расписание на пять рабочих дней. При наличии исследований в демо-клинике повторная загрузка содержимого пропускается. Команда заблокирована в staging и prod.

> Для показа вымышленных данных используйте Vite с `VITE_DEMO=1`. Этот флаг добавляет подпись в кабинеты. Стандартная [Docker-сборка](../frontend/Dockerfile) задаёт `VITE_DEMO=0`. Загрузка данных и показ подписи управляются отдельно.

## Без Docker

Версии как в CI — Python 3.12 и Node.js 22. Каждую группу команд запускайте в новом терминале из корня репозитория. Примеры используют Bash или Zsh. В PowerShell активация окружения выполняется командой `.\.venv\Scripts\Activate.ps1`, переменные задаются через `$env:ИМЯ = "значение"`.

**API и локальная база.** Django читает окружение процесса. Если `DATABASE_URL` отсутствует, используется SQLite в `backend/db.sqlite3`. Не импортируйте весь файл Compose в терминал — адреса `db` и `redis` рассчитаны на сеть контейнеров.

```sh
cd backend
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
export DJANGO_ENV=dev DJANGO_DEBUG=1 DEV_OTP_CODE=111111
export CELERY_TASK_ALWAYS_EAGER=1 ML_SERVICE_URL=""
python manage.py migrate
python manage.py seed_demo --content
python manage.py runserver
```

Для пустой базы пропустите `seed_demo`. После обновления кода повторите `migrate` до запуска API. В этом примере Celery выполняет вызванные задачи сразу, периодические задачи не запускаются. Для работы по расписанию используйте Compose или запустите Redis и в двух терминалах из `backend/` команды `celery -A config worker -l info` и `celery -A config beat -l info`. Для всех процессов укажите общий `REDIS_URL` и отключите `CELERY_TASK_ALWAYS_EAGER`.

**Интерфейс.** [Vite](../frontend/vite.config.ts) проксирует `/api` и `/media` на `http://localhost:8000`. Адрес можно изменить через `VITE_API_PROXY`. Подходит также для API, запущенного в Docker.

```sh
cd frontend
npm ci
VITE_DEMO=1 npm run dev
```

Откройте [localhost:5173](http://localhost:5173). Для обычной базы запустите `npm run dev` без флага.

**ML по необходимости.** Для связи с сервисом перезапустите локальный API с `ML_SERVICE_URL=http://localhost:8001`.

```sh
cd ml
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
uvicorn app.main:app --port 8001
```

## Карта кода

| Где искать | Ответственность |
| --- | --- |
| [config](../backend/config) · [core](../backend/core) | Настройки, маршруты, Celery, права, шифрование, проверка API и команды управления |
| [accounts](../backend/accounts) · [audit](../backend/audit) | Вход через Telegram и SMS, JWT, роли, профиль, согласие, журнал доступа |
| [risk](../backend/risk) · [care](../backend/care) | Анкета и оценка риска, график, запись, дообследования, бот и напоминания |
| [screening](../backend/screening) · [clinics](../backend/clinics) | Снимки, очередь анализа, заключения врача, клиники, врачи и статистика |
| [App.tsx](../frontend/src/App.tsx) · [pages](../frontend/src/pages) | Маршруты, вход, кабинеты `patient`, `doctor` и `clinic`. В последнем также находится кабинет суперадминистратора |
| [lib](../frontend/src/lib) · [locales](../frontend/src/locales) · [test](../frontend/src/test) | API, сессия, типы, форматы дат и чисел, русский и узбекский тексты, тестовые функции |
| [components](../frontend/src/components) · [styles](../frontend/src/styles/index.css) | Фирменная графика, общие компоненты и порядок подключения стилей |
| [ml](../ml) · [deploy](../deploy) | FastAPI, обучение, оценка модели, конфигурация прокси, сертификаты и резервные копии |

## Проверки

Установите зависимости по инструкции выше. Каждый блок выполняется из корня репозитория в отдельной оболочке.

```sh
(
  set -e
  cd backend
  . .venv/bin/activate
  export DJANGO_ENV=test
  ruff check .
  ruff format --check .
  python manage.py makemigrations --check --dry-run
  pytest
)
(cd frontend && npm run lint && npm test && npm run build)
(cd ml && . .venv/bin/activate && ruff check . && ruff format --check . && pytest)
docker compose config -q
docker compose -f docker-compose.yml -f docker-compose.staging.yml config -q
```

[GitHub Actions](../.github/workflows/ci.yml) запускает тесты Django с PostgreSQL 16, проверяет доступные порты staging, включение резервных копий и отказ архивации при отсутствии каталога медиа. Локально для воспроизведения проверок PostgreSQL задайте `DATABASE_URL` отдельной тестовой БД.

## Модель и снимки

Оценка по анкете [Gail / NCI BCRAT](../backend/risk/gail.py) работает независимо от анализа снимков. В [тестах](../backend/risk/tests/test_gail.py) есть сравнение с эталонными расчётами. Используемые таблицы США не валидированы для женщин Узбекистана. Заключение даёт врач.

Сервис [ML](../ml/README.md) содержит обработку DICOM, PNG и JPG, ResNet, Grad-CAM и скрипты обучения. Данные и обученные веса в репозиторий не входят. Без `ml/checkpoints/model.pt` сервис отвечает на запрос анализа кодом `503`. Врач может оформить заключение без подсказки. В prod для подключения проверенной модели нужны профиль Compose `ml` и `CHANCE_ML_URL=http://ml:8001`.

## Telegram

Сайт и Mini App используют общую учётную запись. При первом входе подтвердите собственный номер `+998` через кнопку Telegram. Роль определяет сервер. Напоминания включаются отдельно в профиле.

- **Сайт.** Откройте бота по ссылке со страницы входа. Вернитесь в ту же вкладку и введите одноразовый код. Запрос действует пять минут.
- **Mini App.** Нажмите «Chance» в меню бота или «Открыть Chance» после `/start`. Сервер [проверяет подпись и время запуска](../backend/accounts/telegram_login.py). При прямом открытии `/telegram` вне Telegram используется обычный веб-вход.
- **Интеграция.** Для тестирования используйте отдельного бота, доступный по HTTPS адрес и общий Redis для процессов API. Включённые способы входа возвращает `GET /api/auth/methods/`. В staging и prod без реквизитов Eskiz вход по SMS отключён.

## Развёртывание

Используйте отдельные файлы окружения и базы для каждого стенда. Сверьте [шаблон переменных](../.env.example) с [настройками Django](../backend/config/settings.py) и [конфигурацией Compose](../docker-compose.prod.yml). Храните секреты вне Git с правами `600`.

| Параметры | Что задать |
| --- | --- |
| `DJANGO_SECRET_KEY`, `FIELD_ENCRYPTION_KEY`, `POSTGRES_PASSWORD`, `BACKUP_PASSPHRASE` | Уникальные значения для каждого назначения. Ключ Fernet можно создать командой `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` в окружении API |
| `DJANGO_ALLOWED_HOSTS`, `SITE_URL`, `CORS_ALLOWED_ORIGINS` | Имена хостов через запятую, публичный HTTPS-адрес сайта и разрешённые источники со схемой |
| `TELEGRAM_BOT_USERNAME`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` | Имя без `@`, токен бота и отдельный случайный секрет вебхука |
| `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, `ESKIZ_FROM` | Реквизиты SMS-провайдера при его подключении |

### Staging

Подготовьте `.env.staging`, включая ключи и пароль для архивов. Внешний прокси на том же хосте направляет запросы на `127.0.0.1:8080`, передаёт исходный Host и перезаписывает `X-Forwarded-Proto` по фактической схеме. Явный список файлов исключает локальные порты разработки.

```sh
docker compose -p chance-staging -f docker-compose.yml -f docker-compose.staging.yml \
  --env-file .env.staging up -d --build
```

### Production

Схема проекта предполагает исходники в `/opt/chance/src` и окружение в `/opt/chance/.env.prod`. Выполняйте следующие блоки в одном терминале.

```sh
cd /opt/chance/src
chance_compose() {
  docker compose -p chance --env-file ../.env.prod -f docker-compose.yml -f docker-compose.prod.yml "$@"
}
chance_compose config -q
chance_compose build backend frontend backup
chance_compose up -d --no-build --wait
chance_compose ps
chance_compose exec -T backend python manage.py configure_telegram
```

Для первого суперадминистратора в пустой базе используйте `chance_compose exec backend python manage.py createsuperuser` и подтверждённый номер владельца. Не загружайте демо-данные в рабочую БД.

**HTTPS.** Входной Nginx подключается к сети `chance_edge` и обращается к `chance-ui:8080`. После пересоздания прокси проверьте подключение к сети. Внешний прокси задаёт Host, `X-Forwarded-For` и `X-Forwarded-Proto`. Перед изменением общей конфигурации сохраните её копию и проверьте результат командой `nginx -t` внутри контейнера.

Для [скрипта TLS](../deploy/chance-tls.sh) подготовьте прокси и том `/etc/letsencrypt`.

1. В секции `http` подключите `include /etc/letsencrypt/chance/sites/*.conf;`. В томе создайте каталог `chance/webroot/.well-known/acme-challenge`.
2. В `chance/sites/` поместите [http.conf](../deploy/chance-edge.conf) и отдельные файлы `chance2live.uz.conf` и `api.chance2live.uz.conf`. До первого выпуска сертификатов в каждом блоке `server` задайте `listen 443 ssl`, соответствующий `server_name` и `ssl_reject_handshake on`.
3. После проверки и перечитывания конфигурации убедитесь, что DNS обоих доменов указывает на сервер и порт 80 доступен извне. Экспортируйте имя контейнера Nginx в переменную `CHANCE_PROXY` и запустите скрипт для обоих доменов.

```sh
for domain in chance2live.uz api.chance2live.uz; do
  bash deploy/chance-tls.sh "$domain" --local-check &&
  bash deploy/chance-tls.sh "$domain"
done
```

Экспортируйте `CHANCE_PROXY` также в окружение задания продления. Запускайте скрипт для каждого имени ежедневно в разное время. Он использует общую блокировку, проверяет конфигурацию и перечитывает её при изменениях.

**Активация бота.** После появления публичного HTTPS примените настройки и проверьте результат. Без `--apply` команда только читает состояние бота.

```sh
chance_compose exec -T backend python manage.py configure_telegram --apply
chance_compose exec -T backend python manage.py configure_telegram
```

Ожидаемый результат — `webhook=True` и `menu=web_app`. [Команда](../backend/core/management/commands/configure_telegram.py) проверяет страницу `/telegram` и обработчик `/api/telegram/webhook/`, затем регистрирует вебхук и кнопку меню.

## Защита данных

- **Поля и файлы.** [Fernet](../backend/core/crypto.py) защищает имя и фамилию пациентки, текст заключения, снимки, превью и изображения с тепловой картой. В staging и prod приложение требует валидный ключ. Номер телефона хранится в открытом виде для поиска аккаунта.
- **Доступ.** [Журнал](../backend/audit/models.py) фиксирует входы, ошибки проверки кода, обращения к API с авторизацией за исключением проверки доступности и обновления токена, просмотры снимков и заключений. В служебной панели Django записи доступны только для чтения. Рабочий прокси закрывает внешний доступ к `/django-admin/`.
- **Передача снимков.** [Подготовка к анализу](../backend/screening/anonymize.py) убирает ряд идентификаторов DICOM, частные теги, оверлеи и метаданные PNG/JPG, заменяет ряд UID. Текст в самих пикселях остаётся. ML-сервис держит результаты заданий в памяти.
- **Сессии.** [Клиент](../frontend/src/lib/api.ts) хранит JWT сайта в `localStorage`, Mini App — в `sessionStorage`. Токены доступны JavaScript, поэтому сохраняется риск при XSS. В staging и prod Django задаёт HTTPS-редирект, HSTS и защищённые cookies. [Nginx](../frontend/nginx.conf) применяет CSP и ограничивает встраивание страниц с исключением для запуска Mini App.
- **Размещение.** Для проекта предусмотрено размещение БД, медиа и копий в Узбекистане. Проверьте фактическое размещение перед загрузкой персональных данных. Eskiz получает номер и текст SMS, Telegram — сообщения бота. Для Sentry используйте собственный сервер в Узбекистане или оставьте `SENTRY_DSN` пустым. [Фильтр событий](../backend/core/sentry.py) удаляет тела запросов, cookies и данные пользователя, маскирует номера телефонов.

## Резервные копии

[Сервис backup](../deploy/backup.sh) включён в staging и prod. Локально задайте `BACKUP_PASSPHRASE` в `.env` и выполните `docker compose --profile backup up -d backup`. Сервис каждые сутки создаёт дамп PostgreSQL и архив медиа, шифрует их AES-256-CBC и [проверяет оба архива](../deploy/archive.sh). Срок хранения задаёт `BACKUP_KEEP_DAYS`, по умолчанию 14 дней.

В production копии находятся в `/opt/chance/backups`, локально — в `./backups`. Переносите пары с одной временной меткой на отдельный сервер. Храните резервные экземпляры `BACKUP_PASSPHRASE` и исходного `FIELD_ENCRYPTION_KEY` отдельно от сервера и архивов. Для чтения зашифрованных записей после восстановления нужны оба значения.

Проверяйте [восстановление](../deploy/restore.sh) в изолированном окружении с пустой БД и пустым каталогом медиа, доступным на запись. В production том медиа у контейнера резервного копирования доступен только для чтения.

## Диагностика

| Симптом | Что проверить |
| --- | --- |
| При первом запуске сайт возвращает `502` | Проверьте `docker compose ps`, дождитесь миграций и ответа `/api/health/`. Локальные логи доступны через `docker compose logs --tail 50 backend frontend` |
| В интерфейсе нет тестовых записей | Проверьте, что `seed_demo --content` запускался в той же БД, к которой подключён API. Локальный SQLite и PostgreSQL в Docker независимы |
| Вход через бот не появляется | Проверьте `/api/auth/methods/`, HTTPS в `SITE_URL`, имя бота и результат `configure_telegram` |
| Запрос входа истёк | Начните вход заново из приложения или из исходной вкладки сайта. Не пересылайте контакт другого пользователя |
| Нет напоминаний | Проверьте подписку в профиле и сервисы `beat` и `worker`. Расписание Celery использует `Asia/Tashkent` |
| Подсказка ИИ недоступна | Проверьте `model_loaded` в ответе ML-сервиса. Без обученных весов это ожидаемое состояние |
