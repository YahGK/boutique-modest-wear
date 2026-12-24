from django.db.models import Sum, Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import FinanceSettings, Expense
from .serializers import FinanceSettingsSerializer, ExpenseSerializer
from .services import compute_monthly_stats, compute_year_summary


class FinanceSummaryView(APIView):
    """GET /api/admin/finance/summary/?year=2026"""
    permission_classes = [IsManager]

    def get(self, request):
        year = int(request.query_params.get("year", timezone.now().year))
        return Response(compute_year_summary(year))


class FinanceMonthlyView(APIView):
    """GET /api/admin/finance/monthly/?year=2026"""
    permission_classes = [IsManager]

    def get(self, request):
        year = int(request.query_params.get("year", timezone.now().year))
        settings = FinanceSettings.get()
        months = [compute_monthly_stats(year, m, settings) for m in range(1, 13)]
        return Response({"year": year, "months": months})


class FinanceExpenseListCreateView(APIView):
    """GET / POST /api/admin/finance/expenses/"""
    permission_classes = [IsManager]

    def get(self, request):
        qs = Expense.objects.all().order_by("-spent_at")
        if request.query_params.get("year"):
            qs = qs.filter(spent_at__year=request.query_params["year"])
        if request.query_params.get("category"):
            qs = qs.filter(category=request.query_params["category"])
        return Response(ExpenseSerializer(qs, many=True).data)

    def post(self, request):
        serializer = ExpenseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(created_by=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class FinanceExpenseDetailView(APIView):
    """GET / PATCH / DELETE /api/admin/finance/expenses/<id>/"""
    permission_classes = [IsManager]

    def get(self, request, pk):
        e = get_object_or_404(Expense, pk=pk)
        return Response(ExpenseSerializer(e).data)

    def patch(self, request, pk):
        e = get_object_or_404(Expense, pk=pk)
        serializer = ExpenseSerializer(e, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        e = get_object_or_404(Expense, pk=pk)
        e.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class FinanceSettingsView(APIView):
    """GET / PATCH /api/admin/finance/settings/"""
    permission_classes = [IsManager]

    def get(self, request):
        return Response(FinanceSettingsSerializer(FinanceSettings.get()).data)

    def patch(self, request):
        serializer = FinanceSettingsSerializer(
            FinanceSettings.get(), data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AdminTopProductsView(APIView):
    """
    GET /api/admin/analytics/top-products/?period=30&limit=20
    Classement des produits par ventes sur la periode.
    Ne compte que les commandes payees (statut >= paiement_verifie).
    """
    permission_classes = [IsManager]

    def get(self, request):
        from datetime import timedelta
        from django.utils import timezone
        from apps.orders.models import Order, OrderItem

        try:
            period = int(request.query_params.get("period", 30))
            limit = int(request.query_params.get("limit", 20))
        except (ValueError, TypeError):
            period, limit = 30, 20
        period = max(0, min(period, 365))
        limit = max(1, min(limit, 100))

        paid_statuses = [
            Order.Status.PAIEMENT_VERIFIE,
            Order.Status.EN_PREPARATION,
            Order.Status.EXPEDIEE,
            Order.Status.LIVREE,
        ]

        qs = OrderItem.objects.filter(order__status__in=paid_statuses)
        if period > 0:
            cutoff = timezone.now() - timedelta(days=period)
            qs = qs.filter(order__created_at__gte=cutoff)

        rows = (
            qs.values(
                "product_id",
                "product__name",
                "product__slug",
                "product__is_active",
                "product__seller__commercial_name",
            )
            .annotate(
                quantity_sold=Sum("quantity"),
                revenue=Sum("line_total"),
                orders_count=Count("order_id", distinct=True),
            )
            .order_by("-quantity_sold", "-revenue")[:limit]
        )

        results = []
        for r in rows:
            results.append({
                "product_id": r["product_id"],
                "name": r["product__name"],
                "slug": r["product__slug"],
                "seller_name": r["product__seller__commercial_name"] or "Plateforme",
                "is_active": r["product__is_active"],
                "quantity_sold": r["quantity_sold"] or 0,
                "revenue": str(r["revenue"] or "0.00"),
                "orders_count": r["orders_count"] or 0,
            })

        return Response({"period": period, "limit": limit, "results": results})
