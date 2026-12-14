from rest_framework import serializers

from .models import RiskAssessment

YES_NO_UNKNOWN = ["yes", "no", "unknown"]


class QuestionnaireSerializer(serializers.Serializer):
    """Eight questions. Age comes from the profile; null means "don't know"."""

    had_breast_cancer = serializers.BooleanField()  # 1. cancer / DCIS / LCIS / chest radiation
    brca = serializers.ChoiceField(YES_NO_UNKNOWN)  # 2. BRCA1/2 or a hereditary syndrome
    age_menarche = serializers.IntegerField(min_value=7, max_value=20, allow_null=True)  # 3
    first_birth = serializers.ChoiceField(["age", "none", "unknown"])  # 4
    age_first_birth = serializers.IntegerField(
        min_value=10, max_value=60, allow_null=True, required=False
    )
    relatives = serializers.IntegerField(min_value=0, max_value=10, allow_null=True)  # 5
    biopsies = serializers.IntegerField(min_value=0, max_value=20, allow_null=True)  # 6
    hyperplasia = serializers.ChoiceField(YES_NO_UNKNOWN, required=False)  # 7

    def validate(self, data):
        age = self.context["age"]
        if data["first_birth"] == "age":
            afb = data.get("age_first_birth")
            if afb is None:
                raise serializers.ValidationError({"age_first_birth": "Укажите возраст"})
            if afb > age:
                raise serializers.ValidationError(
                    {"age_first_birth": "Возраст первых родов больше текущего"}
                )
            menarche = data.get("age_menarche")
            if menarche is not None and afb < menarche:
                raise serializers.ValidationError(
                    {"age_first_birth": "Роды не могут быть раньше первой менструации"}
                )
        else:
            data["age_first_birth"] = None
        if data["age_menarche"] is not None and data["age_menarche"] > age:
            raise serializers.ValidationError(
                {"age_menarche": "Возраст первой менструации больше текущего"}
            )
        if not data["biopsies"]:
            data["hyperplasia"] = "unknown"
        data.setdefault("hyperplasia", "unknown")
        return data


class RiskAssessmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = RiskAssessment
        fields = [
            "id",
            "created_at",
            "age",
            "answers",
            "level",
            "refer_reason",
            "five_year_risk",
            "lifetime_risk",
            "avg_five_year_risk",
            "avg_lifetime_risk",
            "recommendation",
            "interval_months",
            "model_version",
        ]
        read_only_fields = fields
