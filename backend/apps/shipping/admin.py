from django.contrib import admin
from .models import Carrier, ShippingZone, ShippingMethod, Shipment, ShipmentItem, TrackingEvent


@admin.register(Carrier)
class CarrierAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("name", "code")


@admin.register(ShippingZone)
class ShippingZoneAdmin(admin.ModelAdmin):
    list_display = ("name", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("name",)


@admin.register(ShippingMethod)
class ShippingMethodAdmin(admin.ModelAdmin):
    list_display = ("name", "carrier", "zone", "pricing_type", "flat_price", "price_per_kg", "is_active")
    list_filter = ("is_active", "pricing_type", "carrier", "zone")
    search_fields = ("name",)


class ShipmentItemInline(admin.TabularInline):
    model = ShipmentItem
    extra = 0
    readonly_fields = ("order_item", "quantity")


class TrackingEventInline(admin.TabularInline):
    model = TrackingEvent
    extra = 0
    fields = ("status", "location", "description", "occurred_at")


@admin.register(Shipment)
class ShipmentAdmin(admin.ModelAdmin):
    list_display = ("number", "order", "carrier", "status", "tracking_number", "shipping_cost", "created_at")
    list_filter = ("status", "carrier")
    search_fields = ("number", "tracking_number", "order__number")
    readonly_fields = ("number", "created_at", "updated_at", "shipped_at", "delivered_at", "total_weight")
    inlines = [ShipmentItemInline, TrackingEventInline]


@admin.register(TrackingEvent)
class TrackingEventAdmin(admin.ModelAdmin):
    list_display = ("shipment", "status", "location", "occurred_at")
    list_filter = ("status",)
    search_fields = ("shipment__number", "location")