from django.urls import path

from . import views

urlpatterns = [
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
