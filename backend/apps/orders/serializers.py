from rest_framework import serializers
from .models import Order, SubOrder, OrderItem, OrderStatusHistory


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = (
            "id", "product", "variant", "product_name", "variant_label",
            "quantity", "unit_price", "line_total",
            "measurements_snapshot", "measurements_text",
        )


class SubOrderSerializer(serializers.ModelSerializer):
    seller_name = serializers.SerializerMethodField()
    items = OrderItemSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = SubOrder
        fields = (
            "id", "number", "seller", "seller_name", "status", "status_display",
            "subtotal", "discount_total", "shipping_cost", "total",
            "commission_total", "seller_payout_total",
            "items", "created_at",
        )

    def get_seller_name(self, obj):
        return obj.seller.commercial_name if obj.seller else "Maison Modest"


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_email = serializers.CharField(source="changed_by.email", read_only=True, default="")

    class Meta:
        model = OrderStatusHistory
        fields = ("id", "from_status", "to_status", "changed_by_email", "note", "created_at")


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    suborders = SubOrderSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Order
        fields = (
            "id", "number", "status", "status_display",
            "currency", "subtotal", "discount_total", "shipping_cost", "total",
            "shipping_address_snapshot", "billing_address_snapshot",
            "created_at", "updated_at", "paid_at", "shipped_at", "delivered_at", "cancelled_at",
            "items", "suborders", "status_history",
        )


class CheckoutSerializer(serializers.Serializer):
    address_id = serializers.IntegerField(required=False)
    shipping_address = serializers.DictField(required=False)
    coupon_code = serializers.CharField(required=False, allow_blank=True)
    payment_method = serializers.CharField(required=False, default="virement")
    note = serializers.CharField(required=False, allow_blank=True)
