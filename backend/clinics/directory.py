"""Curated public listings, deliberately separate from users, clinic accounts and slots."""

import json
from functools import cache
from pathlib import Path

from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from core.regions import REGIONS


@cache
def listings():
    return json.loads(Path(__file__).with_name("directory.json").read_text(encoding="utf-8"))


class ClinicDirectoryView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        region = request.query_params.get("region", "").upper()
        if region and region not in REGIONS:
            raise ValidationError({"region": "Unknown region"})
        return Response([item for item in listings() if not region or item["region"] == region])
