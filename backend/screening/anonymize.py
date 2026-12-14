"""De-identification before an image leaves the backend for the AI service.

DICOM: identifying tags (a subset of the DICOM PS3.15 basic profile) are removed or blanked,
private tags and curves/overlays dropped, UIDs replaced. Raster: re-encoded so EXIF and other
metadata disappear. Text burned into the pixels is NOT removed: the ML service never stores
images and returns only derived results.
"""

from __future__ import annotations

import io

import pydicom
from PIL import Image
from pydicom.uid import generate_uid

# Tags removed entirely.
REMOVE = [
    "PatientName", "PatientID", "PatientBirthDate", "PatientBirthTime", "PatientSex",
    "PatientAge", "PatientAddress", "PatientTelephoneNumbers", "PatientMotherBirthName",
    "OtherPatientIDs", "OtherPatientNames", "OtherPatientIDsSequence", "PatientComments",
    "MedicalRecordLocator", "EthnicGroup", "Occupation", "AdditionalPatientHistory",
    "InstitutionName", "InstitutionAddress", "InstitutionalDepartmentName",
    "ReferringPhysicianName", "ReferringPhysicianAddress", "ReferringPhysicianTelephoneNumbers",
    "PerformingPhysicianName", "OperatorsName", "PhysiciansOfRecord",
    "NameOfPhysiciansReadingStudy",
    "RequestingPhysician", "StationName", "DeviceSerialNumber", "AccessionNumber", "StudyID",
    "StudyDescription", "SeriesDescription", "RequestAttributesSequence", "ImageComments",
    "StudyDate", "SeriesDate", "AcquisitionDate", "ContentDate", "StudyTime", "SeriesTime",
    "AcquisitionTime", "ContentTime", "AcquisitionDateTime", "InstanceCreationDate",
    "InstanceCreationTime", "PerformedProcedureStepStartDate", "PerformedProcedureStepID",
    "ScheduledProcedureStepID", "IssuerOfPatientID", "ResponsiblePerson", "ResponsibleOrganization",
]  # fmt: skip
UIDS = ["StudyInstanceUID", "SeriesInstanceUID", "SOPInstanceUID", "FrameOfReferenceUID"]


def anonymize_dicom(data: bytes) -> bytes:
    ds = pydicom.dcmread(io.BytesIO(data))
    for keyword in REMOVE:
        if keyword in ds:
            delattr(ds, keyword)
    ds.remove_private_tags()
    for group in range(0x6000, 0x6020, 2):  # overlays may carry burned-in text
        for elem in [e for e in ds if e.tag.group == group]:
            del ds[elem.tag]
    for keyword in UIDS:
        if keyword in ds:
            setattr(ds, keyword, generate_uid())
    if getattr(ds, "file_meta", None) is not None and "SOPInstanceUID" in ds:
        ds.file_meta.MediaStorageSOPInstanceUID = ds.SOPInstanceUID
    ds.PatientIdentityRemoved = "YES"
    ds.DeidentificationMethod = "rak basic profile subset"
    out = io.BytesIO()
    ds.save_as(out, enforce_file_format=True)
    return out.getvalue()


def strip_raster_metadata(data: bytes) -> bytes:
    img = Image.open(io.BytesIO(data))
    img.load()
    if img.mode == "P":
        img = img.convert("RGB")
    clean = Image.frombytes(img.mode, img.size, img.tobytes())  # pixels only, no metadata
    out = io.BytesIO()
    clean.save(out, format="PNG")
    return out.getvalue()


def anonymize_for_ai(data: bytes, file_format: str) -> bytes:
    if file_format == "dicom":
        return anonymize_dicom(data)
    return strip_raster_metadata(data)
