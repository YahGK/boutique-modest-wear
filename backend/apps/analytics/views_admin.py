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