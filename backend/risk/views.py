from django.utils import timezone
from rest_framework import mixins, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from accounts.views import HasConsent
from care.schedule import refresh_mammogram_reminder
from core.permissions import IsPatient

from .models import RiskAssessment
from .serializers import QuestionnaireSerializer, RiskAssessmentSerializer
from .service import assess


class RiskAssessmentViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    """Patient's own assessments: history (list), one result, and a new assessment (create)."""

    serializer_class = RiskAssessmentSerializer
    permission_classes = [IsPatient, HasConsent]

    def get_queryset(self):
        return RiskAssessment.objects.filter(patient=self.request.user)

    def create(self, request):
        profile = request.user.patient_profile
        if not profile.birth_date:
            raise ValidationError({"birth_date": "Укажите дату рождения в профиле"})
        today = timezone.localdate()
        ser = QuestionnaireSerializer(data=request.data, context={"age": profile.age_on(today)})
        ser.is_valid(raise_exception=True)
        obj = assess(request.user, profile.birth_date, today, ser.validated_data)
        refresh_mammogram_reminder(request.user, today)
        return Response(RiskAssessmentSerializer(obj).data, status=201)
