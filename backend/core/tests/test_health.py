from rest_framework.test import APIClient


def test_health_is_public():
    response = APIClient().get("/api/health/")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_staging_requires_valid_encryption_key(monkeypatch):
    from runpy import run_path

    import pytest
    from cryptography.fernet import Fernet
    from django.core.exceptions import ImproperlyConfigured

    from config import settings

    monkeypatch.setenv("DJANGO_ENV", "staging")
    monkeypatch.setenv("DJANGO_SECRET_KEY", "test-secret")
    for value in ("", "invalid"):
        monkeypatch.setenv("FIELD_ENCRYPTION_KEY", value)
        with pytest.raises(ImproperlyConfigured, match="FIELD_ENCRYPTION_KEY"):
            run_path(settings.__file__)
    monkeypatch.setenv("FIELD_ENCRYPTION_KEY", Fernet.generate_key().decode())
    assert run_path(settings.__file__)["SECURE_PROXY_SSL_HEADER"] == (
        "HTTP_X_FORWARDED_PROTO",
        "https",
    )


def test_admin_route_and_tls_proxy(settings):
    from django.urls import reverse

    settings.SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    settings.SECURE_SSL_REDIRECT = True
    assert reverse("admin:index") == "/django-admin/"
    api = APIClient()
    assert api.get("/api/health/").status_code == 301
    assert api.get("/api/health/", HTTP_X_FORWARDED_PROTO="https").status_code == 200
