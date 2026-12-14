import io
import re
from datetime import date
from unittest import mock

import numpy as np
import pydicom
import pytest
from django.db import connection
from PIL import Image
from pydicom.dataset import Dataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, generate_uid
from rest_framework.test import APIClient

from accounts.models import PatientProfile, User
from audit.models import AuditLog
from clinics.models import Clinic, Doctor
from core.permissions import Role
from core.sentry import scrub_event
from screening.anonymize import anonymize_dicom, strip_raster_metadata
from screening.models import DoctorReport, Mammogram


def dicom_with_phi() -> bytes:
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = "1.2.840.10008.5.1.4.1.1.1.2"
    meta.MediaStorageSOPInstanceUID = generate_uid()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian
    ds = Dataset()
    ds.file_meta = meta
    ds.SOPClassUID = meta.MediaStorageSOPClassUID
    ds.SOPInstanceUID = meta.MediaStorageSOPInstanceUID
    ds.StudyInstanceUID = "1.2.3.4"
    ds.PatientName = "Karimova^Malika"
    ds.PatientID = "AB1234567"
    ds.PatientBirthDate = "19750401"
    ds.InstitutionName = "Tashkent Clinic 5"
    ds.ReferringPhysicianName = "Yusupova^D"
    ds.StudyDate = "20261120"
    ds.Modality = "MG"
    ds.add_new(0x00091001, "LO", "private secret")
    ds.set_pixel_data(np.arange(64 * 64, dtype=np.uint16).reshape(64, 64), "MONOCHROME2", 12)
    out = io.BytesIO()
    ds.save_as(out, enforce_file_format=True)
    return out.getvalue()


def test_dicom_anonymized_but_pixels_kept():
    original = dicom_with_phi()
    clean = anonymize_dicom(original)
    for secret in (b"Karimova", b"AB1234567", b"19750401", b"Tashkent Clinic", b"Yusupova",
                   b"private secret", b"20261120"):  # fmt: skip
        assert secret in original
        assert secret not in clean
    ds = pydicom.dcmread(io.BytesIO(clean))
    assert ds.PatientIdentityRemoved == "YES"
    assert ds.StudyInstanceUID != "1.2.3.4"
    assert ds.Modality == "MG"
    assert np.array_equal(ds.pixel_array, pydicom.dcmread(io.BytesIO(original)).pixel_array)


def test_raster_metadata_stripped():
    img = Image.fromarray((np.random.default_rng(0).random((20, 20)) * 255).astype(np.uint8))
    exif = Image.Exif()
    exif[0x010E] = "Patient: Karimova Malika"  # ImageDescription
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif.tobytes())
    data = buf.getvalue()
    assert b"Karimova" in data
    clean = strip_raster_metadata(data)
    assert b"Karimova" not in clean
    assert Image.open(io.BytesIO(clean)).size == (20, 20)


@pytest.fixture
def setup():
    clinic = Clinic.objects.create(name="К")
    doctor = User.objects.create_user("+998904000001", role=Role.DOCTOR, clinic=clinic)
    Doctor.objects.create(user=doctor, clinic=clinic, full_name="Д")
    patient = User.objects.create_user("+998904000002", role=Role.PATIENT)
    PatientProfile.objects.create(user=patient, clinic=clinic, birth_date=date(1970, 1, 1),
                                  consent_given=True)  # fmt: skip
    return clinic, doctor, patient


def test_access_journal_records_who_saw_which_patient(setup):
    clinic, doctor, patient = setup
    m = Mammogram.objects.create(patient=patient, clinic=clinic, uploaded_by=doctor,
                                 study_date=date(2026, 11, 1), laterality="L", file_format="png",
                                 file="x", preview="x")  # fmt: skip
    c = APIClient()
    c.force_authenticate(doctor)
    assert c.get(f"/api/doctor/mammograms/{m.id}/").status_code == 200
    entry = AuditLog.objects.get(action="mammogram.view")
    assert (entry.actor, entry.patient, entry.object_id) == (doctor, patient, str(m.id))
    assert entry.actor_role == "doctor"
    # The middleware also records the raw request.
    assert AuditLog.objects.filter(action="api.get", path=f"/api/doctor/mammograms/{m.id}/",
                                   status_code=200).exists()  # fmt: skip


def test_journal_records_jwt_requests_and_logins(setup):
    _, _, patient = setup
    c = APIClient()
    with mock.patch("accounts.views.send_sms") as sms:
        c.post("/api/auth/otp/request/", {"phone": patient.phone}, format="json")
    code = re.search(r"\d{6}", sms.call_args[0][1]).group(0)
    wrong = "000000" if code != "000000" else "111111"
    c.post("/api/auth/otp/verify/", {"phone": patient.phone, "code": wrong}, format="json")
    token = c.post("/api/auth/otp/verify/", {"phone": patient.phone, "code": code},
                   format="json").json()["access"]  # fmt: skip
    c.credentials(HTTP_AUTHORIZATION=f"Bearer {token}", HTTP_X_FORWARDED_FOR="10.1.2.3")
    c.get("/api/me/")
    assert AuditLog.objects.filter(action="auth.login_failed", actor=patient).exists()
    assert AuditLog.objects.filter(action="auth.login", actor=patient).exists()
    me = AuditLog.objects.get(action="api.get", path="/api/me/")
    assert me.actor == patient and me.ip == "10.1.2.3"


def test_journal_is_append_only(setup):
    _, doctor, _ = setup
    entry = AuditLog.objects.create(actor=doctor, action="x")
    with pytest.raises(RuntimeError):
        entry.save()
    with pytest.raises(RuntimeError):
        entry.delete()


def test_report_text_encrypted_at_rest(setup):
    clinic, doctor, patient = setup
    m = Mammogram.objects.create(patient=patient, clinic=clinic, uploaded_by=doctor,
                                 study_date=date(2026, 11, 1), laterality="L", file_format="png",
                                 file="x", preview="x")  # fmt: skip
    DoctorReport.objects.create(mammogram=m, doctor=doctor, birads=4, text="Узел 8 мм слева")
    with connection.cursor() as cur:
        cur.execute("SELECT text FROM screening_doctorreport")
        assert "Узел" not in cur.fetchone()[0]
    assert DoctorReport.objects.get().text == "Узел 8 мм слева"


def test_sentry_scrubs_personal_data():
    event = {
        "request": {
            "data": {"phone": "+998901234567"},
            "cookies": {"s": "1"},
            "headers": {"Authorization": "Bearer x", "Accept": "json"},
            "query_string": "q=+998901234567",
        },  # fmt: skip
        "user": {"id": 5, "ip_address": "1.2.3.4"},
        "extra": {"note": "call +998901234567", "first_name": "Malika"},
        "message": "patient +998901234567 failed",
    }
    out = scrub_event(event, None)
    flat = str(out)
    assert "998901234567" not in flat and "Malika" not in flat and "Bearer" not in flat
    assert "user" not in out and "data" not in out["request"]
    assert out["request"]["headers"]["Accept"] == "json"
