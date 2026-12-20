from django.contrib import admin
from .models import FinanceSettings, Expense


@admin.register(FinanceSettings)
class FinanceSettingsAdmin(admin.ModelAdmin):
    list_display = (
        "id", "initial_capital", "average_basket", "commission_rate",
        "monthly_fixed_costs", "reserve_target", "currency", "updated_at",
    )
    readonly_fields = ("updated_at",)


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ("spent_at", "category", "label", "amount", "created_at")
    list_filter = ("category", "spent_at")
    search_fields = ("label", "note")
    readonly_fields = ("created_at",)