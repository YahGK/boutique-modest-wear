from django.contrib import admin
from .models import StockMovement


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ("variant", "delta", "reason", "related_order", "created_at")
    list_filter = ("reason", "created_at")
    search_fields = ("variant__sku", "variant__product__name")
    readonly_fields = ("created_at",)