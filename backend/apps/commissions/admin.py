from django.contrib import admin
from .models import CommissionRule, Commission


@admin.register(CommissionRule)
class CommissionRuleAdmin(admin.ModelAdmin):
    list_display = ("name", "rule_type", "rate_percent", "fixed_amount",
                    "category", "seller", "priority", "is_active")
    list_filter = ("rule_type", "is_active", "category")
    search_fields = ("name",)


@admin.register(Commission)
class CommissionAdmin(admin.ModelAdmin):
    list_display = ("order", "seller", "base_amount", "amount", "rate_applied", "created_at")
    list_filter = ("seller", "created_at")
    search_fields = ("order__number", "seller__commercial_name")
    readonly_fields = ("created_at",)
