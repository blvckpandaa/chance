from rest_framework.permissions import BasePermission


class Role:
    PATIENT = "patient"
    DOCTOR = "doctor"
    CLINIC_ADMIN = "clinic_admin"
    SUPERADMIN = "superadmin"

    CHOICES = [
        (PATIENT, "Пациентка"),
        (DOCTOR, "Врач"),
        (CLINIC_ADMIN, "Администратор клиники"),
        (SUPERADMIN, "Суперадмин"),
    ]


class HasRole(BasePermission):
    roles: tuple[str, ...] = ()

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role in self.roles)


class IsPatient(HasRole):
    roles = (Role.PATIENT,)


class IsDoctor(HasRole):
    roles = (Role.DOCTOR,)


class IsClinicAdmin(HasRole):
    roles = (Role.CLINIC_ADMIN,)


class IsSuperAdmin(HasRole):
    roles = (Role.SUPERADMIN,)


class IsStaff(HasRole):
    """Doctor, clinic admin or superadmin."""

    roles = (Role.DOCTOR, Role.CLINIC_ADMIN, Role.SUPERADMIN)


class IsClinicManager(HasRole):
    roles = (Role.CLINIC_ADMIN, Role.SUPERADMIN)
