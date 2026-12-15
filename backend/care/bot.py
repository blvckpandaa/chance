"""Handle private chat updates for the Chance website and Mini App."""

import re
import time
from urllib.parse import urlsplit

from django.conf import settings
from django.core.cache import cache

from accounts import telegram_login as auth

from . import telegram

MESSAGES = {
    "ru": {
        "open": "Открыть кабинет пациентки",
        "welcome": "Добро пожаловать в Chance! Здесь можно записаться к врачу "
        "и посмотреть результаты обследований.",
        "ask": "Для входа в кабинет пациентки на сайте Chance подтвердите свой номер +998 "
        "кнопкой ниже.",
        "share": "Поделиться моим номером",
        "invalid": "Нужен ваш собственный номер Telegram в формате +998. "
        "Используйте кнопку отправки номера.",
        "code": "Код входа в кабинет пациентки на {host} — {code}. Действует до 5 минут. "
        "Никому не сообщайте код. Если вы не входили на сайт, проигнорируйте его.",
        "expired": "Запрос уже закрыт. Для входа на сайт начните заново в браузере.",
    },
    "uz": {
        "open": "Bemor kabinetini ochish",
        "welcome": "Chance’ga xush kelibsiz! Bu yerda shifokor qabuliga yozilishingiz "
        "va tekshiruv natijalarini koʻrishingiz mumkin.",
        "ask": "Chance saytida bemor kabinetiga kirish uchun quyidagi tugma orqali "
        "oʻz +998 raqamingizni tasdiqlang.",
        "share": "Raqamimni ulashish",
        "invalid": "Telegram’dagi oʻz +998 raqamingiz kerak. Raqamni yuborish tugmasini bosing.",
        "code": "{host} saytida bemor kabinetiga kirish kodi — {code}. 5 daqiqa amal qiladi. "
        "Kodni hech kimga bermang. Saytga kirmagan boʻlsangiz, bu xabarni e’tiborsiz qoldiring.",
        "expired": "Soʻrov yopilgan. Saytga kirishni brauzerda qayta boshlang.",
    },
}


def app_url():
    return settings.SITE_URL.rstrip("/") + "/telegram"


def send_code(ref, uid, phone, texts):
    code = auth.identify(ref, uid, phone, web=True)
    telegram.send_message(
        str(uid),
        texts["code"].format(host=urlsplit(settings.SITE_URL).hostname, code=code),
        markup={"remove_keyboard": True},
    )


def handle(message, uid):
    """Return False for legacy reminder links, which have a separate token namespace."""
    text = (message.get("text") or "").strip()
    sender = message["from"]
    texts = MESSAGES.get(sender.get("language_code"), MESSAGES["ru"])
    if text in {"/start", "/help", "/app"}:
        telegram.send_message(
            str(uid),
            texts["welcome"],
            markup={"inline_keyboard": [[{"text": texts["open"], "web_app": {"url": app_url()}}]]},
        )
        return True
    match = re.fullmatch(r"/start web_([0-9a-f]{32})", text)
    if match:
        ref = match[1]
        state = auth.pending(ref)
        if not state or state["uid"] or not auth.bind_chat(ref, uid):
            telegram.send_message(str(uid), texts["expired"])
            return True
        texts = MESSAGES[state["language"]]
        if auth.linked_patient(uid):
            send_code(ref, uid, None, texts)
        else:
            auth.wait_for_contact(uid, ref)
            telegram.send_message(
                str(uid),
                texts["ask"],
                markup={
                    "keyboard": [[{"text": texts["share"], "request_contact": True}]],
                    "resize_keyboard": True,
                    "one_time_keyboard": True,
                },
            )
        return True

    contact = message.get("contact")
    if not contact:
        return False
    ref = cache.get(f"tg:contact:{uid}")
    state = auth.pending(ref) if ref else None
    if not state or cache.get(f"tg:sender:{ref}") != uid:
        return True
    texts = MESSAGES[state["language"]]
    phone = str(contact.get("phone_number", "")).removeprefix("+")
    if (
        contact.get("user_id") != uid
        or "forward_origin" in message
        or "forward_date" in message
        or not re.fullmatch("998[0-9]{9}", phone)
        or not -30 <= time.time() - message.get("date", 0) <= auth.TTL
    ):
        cache.set(f"tg:problem:{ref}", "invalid_contact", auth.TTL)
        telegram.send_message(str(uid), texts["invalid"])
        return True
    if state["uid"] == uid:
        auth.identify(ref, uid, "+" + phone, web=False)
    elif not state["uid"]:
        send_code(ref, uid, "+" + phone, texts)
    cache.delete(f"tg:contact:{uid}")
    return True
