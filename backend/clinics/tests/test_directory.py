import re
from collections import Counter
from urllib.parse import urlparse

from rest_framework.test import APIClient

from accounts.models import User
from care.models import Appointment
from clinics.models import Clinic, Doctor
from core.permissions import Role
from core.regions import REGIONS

DIRECTORY = "/api/clinics/directory/"


def test_public_directory_is_read_only_and_does_not_create_accounts_or_slots():
    Clinic.objects.create(name="Unlisted tenant", phone="+998901234567")
    client = APIClient()
    response = client.get(DIRECTORY)
    assert response.status_code == 200
    data = response.json()
    assert not any(c["name"] == "Unlisted tenant" for c in data)
    assert client.post(DIRECTORY, {}, format="json").status_code == 405
    assert client.get("/api/clinics/").status_code in (401, 403)
    assert Clinic.objects.count() == 1
    assert not User.objects.exists()
    assert not Doctor.objects.exists()
    assert not Appointment.objects.exists()


def test_region_coverage_sources_and_unique_clinicians():
    client = APIClient()
    listings = client.get(DIRECTORY).json()
    facilities, physicians = Counter(), Counter()
    names = set()
    assert len({(c["region"], c["name"]) for c in listings}) == len(listings)
    for c in listings:
        facilities[c["region"]] += 1
        physicians[c["region"]] += len(c["doctors"])
        assert all(c[field] for field in ("name", "city", "city_uz", "address", "address_uz"))
        assert re.fullmatch(r"\+998\d{9}", c["phone"])
        assert c["service"] in {"oncology", "mammography", "mammology", "breast_ultrasound"}
        point = c["location"]
        assert 37 <= point["lat"] <= 46 and 55 <= point["lon"] <= 74
        assert point["precision"] in {"clinic", "address"}
        for entry in [c, point, *c["doctors"]]:
            url = urlparse(entry["source"])
            assert url.scheme == "https" and url.hostname
            assert not {"code", "user", "login", "password", "slots"} & entry.keys()
        for d in c["doctors"]:
            assert d["name"] and d["name"] not in names
            names.add(d["name"])
            assert d["specialty"] in {
                "mammologist",
                "oncomammologist",
                "oncologist",
                "sonographer",
                "radiologist",
                "oncologic_surgeon",
            }
    assert set(facilities) == set(physicians) == set(REGIONS)
    for code in REGIONS:
        assert facilities[code] >= 2 and physicians[code] >= 2
        assert client.get(DIRECTORY, {"region": code.lower()}).json() == [
            c for c in listings if c["region"] == code
        ]
    assert client.get(DIRECTORY, {"region": "??"}).status_code == 400


def test_patient_can_set_and_clear_a_preferred_region_without_joining_a_clinic():
    client = APIClient()
    user = User.objects.create_user("+998903000002", role=Role.PATIENT)
    client.force_authenticate(user)
    url = "/api/me/profile/"
    assert client.patch(url, {"region": "XY"}, format="json").status_code == 400
    for region in ("TK", "TO", ""):
        assert client.patch(url, {"region": region}, format="json").status_code == 200
        user.refresh_from_db()  # force_authenticate reuses the same instance across requests.
        patient = client.get("/api/me/").json()
        assert patient["profile"]["region"] == region
        assert not patient["profile"]["consent_given"]
        assert patient["clinic"] is None


def test_only_superadmin_can_assign_a_connected_clinic_region():
    client = APIClient()
    admin = User.objects.create_user("+998903000003", role=Role.SUPERADMIN)
    client.force_authenticate(admin)
    clinic = client.post(
        "/api/admin/clinics/", {"name": "Clinic", "region": "TK"}, format="json"
    ).json()
    url = f"/api/admin/clinics/{clinic['id']}/region/"
    assert clinic["region"] == "TK"
    assert client.patch(url, {"region": "XX"}, format="json").status_code == 400
    data = {"region": "SA", "name": "Ignored"}
    assert client.patch(url, data, format="json").json() == {"region": "SA"}
    client.force_authenticate(User.objects.create_user("+998903000004", role=Role.PATIENT))
    assert client.patch(url, {"region": "TO"}, format="json").status_code == 403
    assert client.get("/api/clinics/").json() == [
        {"id": clinic["id"], "name": "Clinic", "region": "SA", "city": "", "address": ""}
    ]
