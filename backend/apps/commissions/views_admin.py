from datetime import timedelta
from decimal import Decimal

from django.db.models import Sum, Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import CommissionRule, Commission
from .serializers_admin import CommissionRuleSerializer, CommissionSerializer


class AdminCommissionListView(APIView):
    """GET /api/admin/commissions/ (filtres: seller, order, rule, date_from, date_to)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = Commission.objects.select_related("order", "suborder", "seller", "rule").order_by("-created_at")

        if request.query_params.get("seller"):
            qs = qs.filter(seller_id=request.query_params["seller"])
        if request.query_params.get("order"):
            qs = qs.filter(order__number=request.query_params["order"])
        if request.query_params.get("rule"):
            qs = qs.filter(rule_id=request.query_params["rule"])
        if request.query_params.get("date_from"):
            qs = qs.filter(created_at__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(created_at__lte=request.query_params["date_to"])

        return Response(CommissionSerializer(qs[:500], many=True).data)


class AdminCommissionSummaryView(APIView):
    """GET /api/admin/commissions/summary/ — totaux + top vendeurs + top règles."""
    permission_classes = [IsManager]

    def get(self, request):
        now = timezone.now()
        last_30d = now - timedelta(days=30)

        total = Commission.objects.aggregate(s=Sum("amount"))["s"] or Decimal("0.00")
        total_30d = Commission.objects.filter(created_at__gte=last_30d).aggregate(
            s=Sum("amount")
        )["s"] or Decimal("0.00")

        by_seller = list(
            Commission.objects.filter(seller__isnull=False)
            .values("seller__commercial_name")
            .annotate(total=Sum("amount"), count=Count("id"))
            .order_by("-total")[:10]
        )
        for row in by_seller:
            row["total"] = str(row["total"] or "0")

        top_rules = list(
            Commission.objects.filter(rule__isnull=False)
            .values("rule__name")
            .annotate(total=Sum("amount"), count=Count("id"))
            .order_by("-count")[:10]
        )
        for row in top_rules:
            row["total"] = str(row["total"] or "0")

        return Response({
            "total": str(total),
            "total_last_30d": str(total_30d),
            "by_seller": by_seller,
            "top_rules": top_rules,
        })


class AdminCommissionRuleListCreateView(APIView):
    """GET / POST /api/admin/commission-rules/."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = CommissionRule.objects.select_related("category", "seller").order_by("priority", "-created_at")
        if request.query_params.get("is_active") in ("true", "false"):
            qs = qs.filter(is_active=request.query_params["is_active"] == "true")
        return Response(CommissionRuleSerializer(qs, many=True).data)

    def post(self, request):
        ser = CommissionRuleSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        rule = ser.save()
        return Response(CommissionRuleSerializer(rule).data, status=status.HTTP_201_CREATED)


class AdminCommissionRuleDetailView(APIView):
    """GET / PATCH / DELETE /api/admin/commission-rules/<id>/."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        r = get_object_or_404(CommissionRule, pk=pk)
        return Response(CommissionRuleSerializer(r).data)

    def patch(self, request, pk):
        r = get_object_or_404(CommissionRule, pk=pk)
        ser = CommissionRuleSerializer(r, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(CommissionRuleSerializer(r).data)

    def delete(self, request, pk):
        r = get_object_or_404(CommissionRule, pk=pk)
        r.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)