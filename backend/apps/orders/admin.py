from django.contrib import admin
from .models import Order, SubOrder, OrderItem, OrderStatusHistory


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    fields = ("product_name", "variant_label", "quantity", "unit_price",
              "line_total", "measurements_text")
    readonly_fields = ("product_name", "variant_label", "quantity", "unit_price",
                       "line_total", "measurements_text")
    can_delete = False


class SubOrderInline(admin.TabularInline):
    model = SubOrder
    extra = 0
    fields = ("number", "seller", "status", "subtotal", "discount_total",
              "shipping_cost", "total", "commission_total", "seller_payout_total")
    readonly_fields = ("number", "commission_total", "seller_payout_total")
    show_change_link = True


class OrderStatusHistoryInline(admin.TabularInline):
    model = OrderStatusHistory
    extra = 0
    readonly_fields = ("from_status", "to_status", "changed_by", "note", "created_at")
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("number", "user", "status", "total", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("number", "user__email")
    readonly_fields = ("number", "subtotal", "discount_total", "shipping_cost", "total",
                       "shipping_address_snapshot", "billing_address_snapshot",
                       "created_at", "updated_at", "paid_at", "shipped_at",
                       "delivered_at", "cancelled_at")
    inlines = [SubOrderInline, OrderItemInline, OrderStatusHistoryInline]
    fieldsets = (
        ("Entête", {"fields": ("number", "user", "status", "coupon", "currency")}),
        ("Montants", {"fields": ("subtotal", "discount_total", "shipping_cost", "total")}),
        ("Adresses", {"fields": ("shipping_address_snapshot", "billing_address_snapshot")}),
        ("Dates", {"fields": ("created_at", "updated_at", "paid_at", "shipped_at",
                              "delivered_at", "cancelled_at")}),
        ("Note interne", {"fields": ("internal_note",)}),
    )


@admin.register(SubOrder)
class SubOrderAdmin(admin.ModelAdmin):
    list_display = ("number", "order", "seller", "status", "total",
                    "commission_total", "seller_payout_total")
    list_filter = ("status", "seller")
    search_fields = ("number", "order__number", "seller__commercial_name")
    readonly_fields = ("number", "commission_total", "seller_payout_total")


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = ("order", "suborder", "product_name", "quantity", "line_total")
    search_fields = ("product_name", "order__number")
    readonly_fields = ("measurements_snapshot", "measurements_text")
