from django.db.models import Sum, Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import SubscriptionPlan, SellerSubscription, SubscriptionPayment
from .serializers_admin import (
    SubscriptionPlanSerializer,
    SellerSubscriptionSerializer,
    SubscriptionPaymentSerializer,
)


class AdminSubscriptionListView(APIView):
    """GET /api/admin/subscriptions/ (filtres: status, seller, plan)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = SellerSubscription.objects.select_related("seller", "plan").order_by("-created_at")

        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        if request.query_params.get("seller"):
            qs = qs.filter(seller_id=request.query_params["seller"])
        if request.query_params.get("plan"):
            qs = qs.filter(plan_id=request.query_params["plan"])

        return Response(SellerSubscriptionSerializer(qs[:500], many=True).data)


class AdminSubscriptionSummaryView(APIView):
    """GET /api/admin/subscriptions/summary/ — stats agrégées."""
    permission_classes = [IsManager]

    def get(self, request):
        now = timezone.now()
        active = SellerSubscription.objects.filter(status="active", expires_at__gte=now).count()
        expired = SellerSubscription.objects.filter(status="expired").count()
        cancelled = SellerSubscription.objects.filter(status="cancelled").count()

        revenue_total = SubscriptionPayment.objects.aggregate(
            s=Sum("amount")
        )["s"] or 0

        by_plan = list(
            SellerSubscription.objects.filter(status="active")
            .values("plan__name")
            .annotate(count=Count("id"))
            .order_by("-count")
        )

        return Response({
            "active_count": active,
            "expired_count": expired,
            "cancelled_count": cancelled,
            "revenue_total": str(revenue_total),
            "by_plan": by_plan,
        })


class AdminSubscriptionPlanListCreateView(APIView):
    """GET / POST /api/admin/subscriptions/plans/."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = SubscriptionPlan.objects.all().order_by("order", "price")
        if request.query_params.get("is_active") in ("true", "false"):
            qs = qs.filter(is_active=request.query_params["is_active"] == "true")
        return Response(SubscriptionPlanSerializer(qs, many=True).data)

    def post(self, request):
        ser = SubscriptionPlanSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        plan = ser.save()
        return Response(SubscriptionPlanSerializer(plan).data, status=status.HTTP_201_CREATED)


class AdminSubscriptionPlanDetailView(APIView):
    """GET / PATCH / DELETE /api/admin/subscriptions/plans/<id>/."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        p = get_object_or_404(SubscriptionPlan, pk=pk)
        return Response(SubscriptionPlanSerializer(p).data)

    def patch(self, request, pk):
        p = get_object_or_404(SubscriptionPlan, pk=pk)
        ser = SubscriptionPlanSerializer(p, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(SubscriptionPlanSerializer(p).data)

    def delete(self, request, pk):
        p = get_object_or_404(SubscriptionPlan, pk=pk)
        p.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminSubscriptionPaymentListView(APIView):
    """GET /api/admin/subscriptions/payments/."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = SubscriptionPayment.objects.select_related(
            "subscription", "subscription__seller", "subscription__plan"
        ).order_by("-paid_at")
        return Response(SubscriptionPaymentSerializer(qs[:500], many=True).data)