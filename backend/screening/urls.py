from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("doctor/mammograms", views.DoctorMammogramViewSet, basename="doctor-mammogram")

urlpatterns = [
    path("doctor/patients/", views.DoctorPatientsView.as_view(), name="doctor-patients"),
    path("doctor/followups/", views.FollowupListView.as_view(), name="doctor-followups"),
    path("me/mammograms/", views.PatientMammogramsView.as_view(), name="my-mammograms"),
    path(
        "me/mammograms/<int:pk>/image/",
        views.PatientMammogramImageView.as_view(),
        name="my-mammogram-image",
    ),
    *router.urls,
]
