"""Records every authenticated API request (JWT is resolved by DRF, so we re-check it here)."""

from rest_framework_simplejwt.authentication import JWTAuthentication

from .log import audit

SKIP_PREFIXES = ("/api/health/", "/api/auth/refresh/")


class AuditMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response
        self.jwt = JWTAuthentication()

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith("/api/") and not request.path.startswith(SKIP_PREFIXES):
            user = self._user(request)
            if user is not None:
                audit(
                    request,
                    f"api.{request.method.lower()}",
                    status_code=response.status_code,
                    actor=user,
                )
        return response

    def _user(self, request):
        user = getattr(request, "user", None)
        if user is not None and user.is_authenticated:
            return user
        try:
            result = self.jwt.authenticate(request)
        except Exception:  # noqa: BLE001 - invalid tokens are DRF's business, not ours
            return None
        return result[0] if result else None
