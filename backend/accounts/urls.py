from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import staff, telegram_login, views

urlpatterns = [
    path("auth/staff/login/", staff.WorkLogin.as_view()),
    path("auth/staff/password/", staff.ChangePassword.as_view()),
    path("auth/methods/", telegram_login.MethodsView.as_view()),
    path("auth/telegram/start/", telegram_login.TelegramStart.as_view()),
    path("auth/telegram/verify/", telegram_login.TelegramVerify.as_view()),
    path("auth/otp/request/", views.OTPRequestView.as_view(), name="otp-request"),
    path("auth/otp/verify/", views.OTPVerifyView.as_view(), name="otp-verify"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("me/", views.MeView.as_view(), name="me"),
    path("me/profile/", views.PatientProfileView.as_view(), name="patient-profile"),
]
