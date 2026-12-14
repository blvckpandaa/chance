# Скрининг рака груди: MVP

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
| `docker-compose.yml` | весь стек одной командой |
| `.github/workflows/ci.yml` | линтеры и тесты для всех трёх частей |

## Запуск одной командой

Нужен Docker Desktop.

```
cp .env.example .env      # необязательно: без .env работают значения для разработки
docker compose up --build
```

- сайт: http://localhost:8080
- API: http://localhost:8000/api/health/
- ML: http://localhost:8001/health

В dev-режиме SMS не отправляются: код пишется в лог бэкенда, а при `DJANGO_DEBUG=1`
подходит фиксированный `DEV_OTP_CODE` (по умолчанию `111111`).

Staging: `docker compose -f docker-compose.yml -f docker-compose.staging.yml --env-file .env.staging up -d --build`.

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

## Секреты

Ключи Eskiz, Telegram, Sentry и ключ шифрования задаются только через переменные окружения
(см. `.env.example`). Пустое значение включает заглушку: сообщения пишутся в лог.
