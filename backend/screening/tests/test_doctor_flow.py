import base64
import io
from datetime import date
from pathlib import Path
from unittest import mock

import numpy as np
import pytest
from django.conf import settings
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import PatientProfile, User
from clinics.models import Clinic, Doctor
from core.permissions import Role
from screening.models import AIResult, Mammogram
from screening.tasks import ModelUnavailable


def png_bytes(size=(64, 80)) -> bytes:
    arr = (np.random.default_rng(0).random(size[::-1]) * 255).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="PNG")
    return buf.getvalue()


ML_RESULT = {
    "probability": 0.83,
    "label": "suspicious",
    "threshold": 0.4,
    "model_version": "resnet50-test",
    "image_png": base64.b64encode(png_bytes()).decode(),
    "heatmap_png": base64.b64encode(png_bytes()).decode(),
    "overlay_png": base64.b64encode(png_bytes()).decode(),
}


@pytest.fixture
def clinic():
    return Clinic.objects.create(name="Клиника А")


@pytest.fixture
def doctor(clinic):
    user = User.objects.create_user("+998901000001", role=Role.DOCTOR, clinic=clinic)
    Doctor.objects.create(user=user, clinic=clinic, full_name="Др. Каримова")
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def patient_user():
    user = User.objects.create_user("+998901000002", role=Role.PATIENT)
    PatientProfile.objects.create(user=user, birth_date=date(1975, 4, 1), consent_given=True)
    return user


def attach(doctor, phone="+998901000002"):
    resp = doctor.post("/api/doctor/patients/", {"phone": phone}, format="json")
    assert resp.status_code == 201, resp.content
    return resp.json()


def upload(doctor, data=None, name="m.png"):
    from django.core.files.uploadedfile import SimpleUploadedFile

    f = SimpleUploadedFile(name, data or png_bytes(), content_type="application/octet-stream")
    return doctor.post(
        "/api/doctor/mammograms/",
        {
            "patient_phone": "+998901000002",
            "study_date": "2026-11-20",
            "laterality": "L",
            "view": "CC",
            "file": f,
        },  # fmt: skip
        format="multipart",
    )


def test_full_path_upload_ai_report_patient_sees(
    doctor, patient_user, django_capture_on_commit_callbacks
):
    attach(doctor)
    with (
        mock.patch("screening.tasks.call_ml", return_value=ML_RESULT) as ml,
        django_capture_on_commit_callbacks(execute=True),
    ):
        resp = upload(doctor)
    assert resp.status_code == 201, resp.content
    mid = resp.json()["id"]
    ml.assert_called_once()

    detail = doctor.get(f"/api/doctor/mammograms/{mid}/").json()
    assert detail["status"] == "analyzed"
    assert detail["ai_result"]["probability"] == 0.83
    assert detail["ai_result"]["label"] == "suspicious"
    assert detail["patient"]["journey_stage"] == "screening"  # doctor sees the current stage
    for kind in ("image", "overlay", "ai-image"):
        r = doctor.get(f"/api/doctor/mammograms/{mid}/{kind}/")
        assert r.status_code == 200 and r.content[:4] == b"\x89PNG"

    # Report must say whether the doctor agrees with the AI hint.
    bad = doctor.post(f"/api/doctor/mammograms/{mid}/report/",
                      {"birads": 4, "text": "Узел 8 мм"}, format="json")  # fmt: skip
    assert bad.status_code == 400
    ok = doctor.post(
        f"/api/doctor/mammograms/{mid}/report/",
        {"birads": 4, "agrees_with_ai": True, "text": "Узел 8 мм, рекомендована биопсия"},
        format="json",
    )
    assert ok.status_code == 201, ok.content
    assert ok.json()["needs_followup"] is True
    assert Mammogram.objects.get(pk=mid).status == "reported"

    followups = doctor.get("/api/doctor/followups/").json()
    assert [f["mammogram_id"] for f in followups] == [mid]

    patient = APIClient()
    patient.force_authenticate(patient_user)
    mine = patient.get("/api/me/mammograms/").json()
    assert len(mine) == 1
    assert mine[0]["report"]["birads"] == 4
    assert mine[0]["report"]["doctor_name"] == "Др. Каримова"
    assert "ai_result" not in mine[0]  # AI hint is for the doctor only
    assert patient.get(f"/api/me/mammograms/{mid}/image/").status_code == 200


def test_files_are_encrypted_on_disk(doctor, patient_user):
    attach(doctor)
    data = png_bytes()
    with mock.patch("screening.views.analyze_mammogram"):
        mid = upload(doctor, data).json()["id"]
    raw = Path(settings.MEDIA_ROOT, Mammogram.objects.get(pk=mid).file.name).read_bytes()
    assert raw != data and b"PNG" not in raw[:16]


def test_model_unavailable_still_allows_report(
    doctor, patient_user, django_capture_on_commit_callbacks
):
    attach(doctor)
    with (
        mock.patch("screening.tasks.call_ml", side_effect=ModelUnavailable("no model")),
        django_capture_on_commit_callbacks(execute=True),
    ):
        mid = upload(doctor).json()["id"]
    assert AIResult.objects.get(mammogram_id=mid).status == "unavailable"
    resp = doctor.post(f"/api/doctor/mammograms/{mid}/report/",
                       {"birads": 1, "text": "Норма"}, format="json")  # fmt: skip
    assert resp.status_code == 201
    assert resp.json()["agrees_with_ai"] is None
    assert resp.json()["needs_followup"] is False
    assert doctor.get("/api/doctor/followups/").json() == []


def test_upload_requires_attached_patient(doctor, patient_user):
    assert upload(doctor).status_code == 400


def test_rejects_non_image(doctor, patient_user):
    attach(doctor)
    resp = upload(doctor, b"%PDF-1.4 not an image", "x.pdf")
    assert resp.status_code == 400


def test_doctor_from_other_clinic_has_no_access(doctor, patient_user):
    attach(doctor)
    with mock.patch("screening.views.analyze_mammogram"):
        mid = upload(doctor).json()["id"]
    other_clinic = Clinic.objects.create(name="Клиника Б")
    other = User.objects.create_user("+998901000009", role=Role.DOCTOR, clinic=other_clinic)
    c = APIClient()
    c.force_authenticate(other)
    assert c.get(f"/api/doctor/mammograms/{mid}/").status_code == 404
    assert c.get(f"/api/doctor/mammograms/{mid}/image/").status_code == 404
    assert c.get("/api/doctor/mammograms/").json()["count"] == 0


def test_patient_cannot_use_doctor_api(patient_user):
    c = APIClient()
    c.force_authenticate(patient_user)
    assert c.get("/api/doctor/mammograms/").status_code == 403


@pytest.mark.parametrize("role", [Role.DOCTOR, Role.CLINIC_ADMIN, Role.SUPERADMIN])
def test_attach_uses_separate_patient_record_for_staff_phone(doctor, clinic, role):
    other = Clinic.objects.create(name="Клиника Б") if role != Role.SUPERADMIN else None
    staff = User.objects.create_user("+998901000002", role=role, clinic=other)
    result = attach(doctor, phone=staff.phone)
    patient = User.objects.get(phone=staff.phone, role=Role.PATIENT)
    assert result["id"] == patient.pk != staff.pk
    assert patient.patient_profile.clinic == clinic
    staff.refresh_from_db()
    assert staff.role == role and staff.clinic == other
    assert not PatientProfile.objects.filter(user=staff).exists()
    assert attach(doctor, phone=staff.phone)["id"] == patient.pk
    assert doctor.get("/api/doctor/patients/").json() == [result]


def test_call_ml_polls_queue(settings):
    from screening.tasks import call_ml

    settings.ML_SERVICE_URL = "http://ml:8001"
    post = mock.Mock(status_code=202, json=lambda: {"job_id": "j1"})
    states = iter([{"status": "running"}, {"status": "done", "result": ML_RESULT}])
    get = mock.Mock(side_effect=lambda *a, **k: mock.Mock(json=lambda: next(states)))
    with (
        mock.patch("screening.tasks.requests.post", return_value=post),
        mock.patch("screening.tasks.requests.get", get),
    ):
        assert call_ml(b"img", sleep=lambda s: None) == ML_RESULT
    assert get.call_count == 2


def test_waiting_filter_runs_before_pagination(doctor, clinic, patient_user):
    from screening.models import DoctorReport

    attach(doctor)
    uploader = User.objects.get(clinic=clinic)

    def image(status):
        return Mammogram.objects.create(
            patient=patient_user,
            clinic=clinic,
            uploaded_by=uploader,
            laterality="L",
            study_date=date(2026, 11, 20),
            file_format="png",
            file="x",
            preview="x",
            status=status,
        )

    pending = [image("ai_unavailable") for _ in range(3)]
    for _ in range(50):
        image("reported")
    # Old workers could overwrite a reported status. Never add that record to the queue.
    old = image("analyzed")
    DoctorReport.objects.create(mammogram=old, doctor=uploader, birads=1, text="x")
    url = "/api/doctor/mammograms/"
    assert doctor.get(url).json()["count"] == 54
    assert len(doctor.get(url + "?page=2").json()["results"]) == 4
    waiting = doctor.get(url + "?status=waiting").json()
    assert waiting["count"] == 3
    assert [m["id"] for m in waiting["results"]] == [m.id for m in reversed(pending)]


@pytest.mark.parametrize("unavailable", [True, False])
def test_reanalysis_preserves_doctor_report(doctor, patient_user, unavailable):
    from screening.tasks import analyze_mammogram

    attach(doctor)
    mid = upload(doctor).json()["id"]
    assert (
        doctor.post(
            f"/api/doctor/mammograms/{mid}/report/", {"birads": 4, "text": "x"}, format="json"
        ).status_code
        == 201
    )

    def ml(_):
        assert Mammogram.objects.get(pk=mid).status == "reported"
        if unavailable:
            raise ModelUnavailable()
        return ML_RESULT

    with mock.patch("screening.tasks.call_ml", side_effect=ml):
        assert analyze_mammogram(mid) == ("unavailable" if unavailable else "done")
    assert Mammogram.objects.get(pk=mid).status == "reported"
    assert doctor.get("/api/doctor/mammograms/?status=waiting").json()["count"] == 0


def test_attach_does_not_transfer_a_patient(doctor, patient_user):
    other = Clinic.objects.create(name="Other")
    User.objects.create_user(patient_user.phone, role=Role.CLINIC_ADMIN, clinic=other)
    profile = patient_user.patient_profile
    profile.clinic = other
    profile.save()
    response = doctor.post("/api/doctor/patients/", {"phone": patient_user.phone}, format="json")
    assert response.status_code == 400
    profile.refresh_from_db()
    assert profile.clinic == other
