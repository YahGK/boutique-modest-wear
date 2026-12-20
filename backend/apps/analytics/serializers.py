from rest_framework import serializers
from .models import FinanceSettings, Expense


class FinanceSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinanceSettings
        fields = (
            "initial_capital", "average_basket", "commission_rate",
            "variable_cost_rate", "monthly_fixed_costs",
            "initial_launch_cost", "reserve_target",
            "target_monthly_orders", "currency", "updated_at",
        )
        read_only_fields = ("updated_at",)


class ExpenseSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = Expense
        fields = (
            "id", "category", "category_display", "label", "amount",
            "spent_at", "note", "created_at",
        )
        read_only_fields = ("id", "created_at")