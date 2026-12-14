from django.urls import path

from . import views

urlpatterns = [
    path("me/screening/", views.ScreeningView.as_view(), name="screening"),
    path("me/telegram-link/", views.TelegramLinkView.as_view(), name="telegram-link"),
    path("telegram/webhook/", views.telegram_webhook, name="telegram-webhook"),
]
