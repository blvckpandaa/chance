# ML: подсказка врачу «подозрительно / норма»

AI только подсказывает врачу и не ставит диагноз.

## Сервис инференса

```
uvicorn app.main:app --port 8001
```

| Метод | Что делает |
|---|---|
| `GET /health` | загружена ли модель и её версия |
| `POST /v1/jobs` (file) | ставит снимок в очередь, отвечает `job_id` |
| `GET /v1/jobs/{id}` | статус и результат: вероятность, метка, heatmap и наложение (PNG base64) |
| `POST /v1/predict` (file) | то же синхронно |

Без файла `checkpoints/model.pt` (путь задаёт `ML_MODEL_PATH`) сервис отвечает 503 на
анализ: необученную модель врачу не показываем.

## Предобработка (`app/preprocess.py`)

DICOM (pydicom, VOI LUT, инверсия MONOCHROME1) или PNG/JPG → нормализация по перцентилям →
обрезка фона (Otsu и самый большой контур, OpenCV) → поворот грудной стенкой влево → CLAHE →
квадрат 512×512.

## Данные и обучение

Датасеты в репозиторий не входят, скачиваются отдельно по их лицензиям:
- VinDr-Mammo: PhysioNet, нужен credentialed-доступ;
- CBIS-DDSM: TCIA, около 160 ГБ.

```
python -m train.prepare --vindr data/vindr --cbis data/cbis --out data/index.csv
python -m train.train --index data/index.csv --out checkpoints/model.pt --pretrained --epochs 20
python -m train.evaluate --index data/index.csv --checkpoint checkpoints/model.pt
```

- Разбиение по пациенткам: снимки одной женщины не попадают в разные выборки.
- Порог выбирается на валидации под чувствительность 90%: при скрининге пропуск хуже
  ложной тревоги.
- Отчёт пишется в `reports/metrics.md` и `reports/metrics.json`: AUC с 95% доверительным
  интервалом, чувствительность и специфичность на отложенной выборке.

Обучать нужно на GPU: на CPU одна эпоха по VinDr идёт много часов.
