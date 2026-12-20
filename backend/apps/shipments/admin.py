from django.contrib import admin
from .models import Shipment


@admin.register(Shipment)
class ShipmentAdmin(admin.ModelAdmin):
    list_display = ("order", "status", "carrier", "tracking_number", "shipped_at", "delivered_at")
    list_filter = ("status", "carrier")
    search_fields = ("order__number", "tracking_number")