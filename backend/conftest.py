import pytest


@pytest.fixture(autouse=True)
def _test_settings(settings, tmp_path):
    settings.CELERY_TASK_ALWAYS_EAGER = True
    settings.MEDIA_ROOT = tmp_path / "media"
    settings.DEV_OTP_CODE = ""


@pytest.fixture(autouse=True)
def _enable_db(db):
    """All backend tests may use the database."""
