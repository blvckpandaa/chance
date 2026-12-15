from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/", include("core.urls")),
    path("api/", include("accounts.urls")),
    path("api/", include("risk.urls")),
    path("api/", include("care.urls")),
    path("api/", include("screening.urls")),
    path("api/", include("clinics.urls")),
]
