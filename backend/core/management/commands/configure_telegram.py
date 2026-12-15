"""Configure only this bot's Chance Mini App and HTTPS webhook."""

import secrets
from urllib.parse import urlsplit

import requests
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from accounts.telegram_login import enabled
from care.bot import app_url


def call(method, **payload):
    try:
        result = requests.post(
            f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/{method}",
            json=payload,
            timeout=15,
            allow_redirects=False,
        )
        result.raise_for_status()
        data = result.json()
        if data.get("ok"):
            return data["result"]
    except (requests.RequestException, ValueError, KeyError):
        pass  # Transport exception URLs can contain the bot token.
    raise CommandError(f"Telegram {method} failed")


class Command(BaseCommand):
    help = "Check bot identity. Use --apply after the public HTTPS endpoint is ready."

    def add_arguments(self, parser):
        parser.add_argument("--apply", action="store_true")

    def handle(self, *args, **options):
        host = urlsplit(settings.SITE_URL)
        if not enabled() or host.hostname not in settings.ALLOWED_HOSTS:
            raise CommandError("Configure the bot, webhook secret, public HTTPS site and host.")
        me = call("getMe")
        if me["username"].lower() != settings.TELEGRAM_BOT_USERNAME.lower().lstrip("@"):
            raise CommandError("Bot username mismatch")
        base = settings.SITE_URL.rstrip("/")
        url = base + "/api/telegram/webhook/"
        current = call("getWebhookInfo")["url"]
        menu = call("getChatMenuButton")
        if current and current != url:
            raise CommandError("This bot already has a different webhook")
        if menu.get("type") == "web_app" and menu["web_app"]["url"] != app_url():
            raise CommandError("This bot already has a different Mini App")
        self.stdout.write(f"@{me['username']} · webhook={current == url} · menu={menu['type']}")
        if not options["apply"]:
            return
        # Prove that the public endpoint routes to this deployment before enabling delivery.
        try:
            page = requests.get(app_url(), timeout=8, allow_redirects=False)
            if page.status_code != 200 or 'id="root"' not in page.text:
                raise CommandError("Public Mini App page failed")
            denied = requests.post(url, json={}, timeout=8, allow_redirects=False)
            if denied.status_code != 403:
                raise CommandError("Unauthenticated webhook must be denied")
            check = requests.post(
                url,
                headers={"X-Telegram-Bot-Api-Secret-Token": settings.TELEGRAM_WEBHOOK_SECRET},
                json={"update_id": secrets.randbits(30)},
                timeout=8,
                allow_redirects=False,
            )
            if check.status_code != 200 or check.json() != {"ok": True}:
                raise CommandError("Webhook probe failed")
        except (requests.RequestException, ValueError):
            raise CommandError("Public HTTPS check failed") from None
        call(
            "setWebhook",
            url=url,
            secret_token=settings.TELEGRAM_WEBHOOK_SECRET,
            allowed_updates=["message"],
            drop_pending_updates=False,
        )
        call(
            "setChatMenuButton",
            menu_button={"type": "web_app", "text": "Chance", "web_app": {"url": app_url()}},
        )
        if (
            call("getWebhookInfo")["url"] != url
            or call("getChatMenuButton").get("web_app", {}).get("url") != app_url()
        ):
            raise CommandError("Telegram did not confirm the new settings")
        self.stdout.write(self.style.SUCCESS("Webhook and Mini App menu verified"))
