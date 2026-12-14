from django.urls import path

from . import appointments, views

urlpatterns = [
    path("me/screening/", views.ScreeningView.as_view(), name="screening"),
    path("me/telegram-link/", views.TelegramLinkView.as_view(), name="telegram-link"),
    path("telegram/webhook/", views.telegram_webhook, name="telegram-webhook"),
    path("clinics/", appointments.ClinicListView.as_view(), name="clinics"),
    path("slots/", appointments.FreeSlotsView.as_view(), name="free-slots"),
    path("me/appointments/", appointments.MyAppointmentsView.as_view(), name="my-appointments"),
    path(
        "me/appointments/<int:pk>/cancel/",
        appointments.MyAppointmentCancelView.as_view(),
        name="my-appointment-cancel",
    ),
    path("doctor/slots/", appointments.DoctorSlotsView.as_view(), name="doctor-slots"),
    path(
        "doctor/appointments/<int:pk>/<str:action>/",
        appointments.DoctorAppointmentActionView.as_view(),
        name="doctor-appointment-action",
    ),
    path(
        "doctor/patients/<int:patient_id>/journey/",
        appointments.DoctorJourneyView.as_view(),
        name="doctor-journey",
    ),
]
