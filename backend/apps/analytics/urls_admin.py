from django.urls import path
from .views_admin import (
    FinanceSummaryView,
    FinanceMonthlyView,
    FinanceExpenseListCreateView,
    FinanceExpenseDetailView,
    FinanceSettingsView,
    AdminTopProductsView,
)

urlpatterns = [
    path("summary/", FinanceSummaryView.as_view(), name="finance_summary"),
    path("monthly/", FinanceMonthlyView.as_view(), name="finance_monthly"),
    path("expenses/", FinanceExpenseListCreateView.as_view(), name="finance_expenses"),
    path("expenses/<int:pk>/", FinanceExpenseDetailView.as_view(), name="finance_expense_detail"),
    path("settings/", FinanceSettingsView.as_view(), name="finance_settings"),
    path("top-products/", AdminTopProductsView.as_view(), name="admin_top_products"),
]