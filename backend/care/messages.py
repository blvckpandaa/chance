"""Reminder texts in Uzbek and Russian. Short: they also go out as SMS."""

TEXTS = {
    "mammogram_due": {
        "ru": "Пора пройти маммографию по вашему графику. Запишитесь в кабинете: {url}",
        "uz": "Jadvalingiz boʻyicha mammografiyadan oʻtish vaqti keldi. Kabinetda yoziling: {url}",
    },
    "dropout": {
        "ru": "Вам назначено дообследование, но оно ещё не пройдено. Запишитесь к врачу: {url}",
        "uz": "Sizga qoʻshimcha tekshiruv tayinlangan, lekin u hali oʻtilmagan. "
        "Shifokorga yoziling: {url}",
    },
    "appointment": {
        "ru": "Напоминаем о записи к врачу {when}. Адрес: {place}",
        "uz": "Shifokor qabuli {when} da. Manzil: {place}",
    },
    "telegram_linked": {
        "ru": "Готово: напоминания о маммографии будут приходить сюда.",
        "uz": "Tayyor: mammografiya haqidagi eslatmalar shu yerga keladi.",
    },
}


def render(kind: str, language: str, **params) -> str:
    variants = TEXTS[kind]
    params.setdefault("url", "")
    return variants.get(language, variants["ru"]).format(**params).strip()
