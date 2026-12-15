from django.urls import path

from . import views
from .directory import ClinicDirectoryView

urlpatterns = [
    path("clinics/directory/", ClinicDirectoryView.as_view(), name="clinic-directory"),
    path("admin/clinics/<int:pk>/region/", views.ClinicRegionView.as_view()),
    path("clinic/doctors/<int:pk>/reset-password/", views.DoctorPasswordReset.as_view()),
    path(
        "admin/clinics/<int:pk>/admins/<int:user_id>/reset-password/",
        views.AdminPasswordReset.as_view(),
    ),
    path("clinic/doctors/", views.ClinicDoctorsView.as_view(), name="clinic-doctors"),
    path("clinic/doctors/<int:pk>/", views.ClinicDoctorDetailView.as_view(), name="clinic-doctor"),
    path("clinic/stats/", views.StatsView.as_view(), name="clinic-stats"),
    path("admin/clinics/", views.AdminClinicsView.as_view(), name="admin-clinics"),
    path(
        "admin/clinics/<int:pk>/admins/",
        views.AdminClinicAdminsView.as_view(),
        name="admin-clinic-admins",
    ),
]
