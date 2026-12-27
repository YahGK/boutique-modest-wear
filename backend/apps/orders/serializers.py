from rest_framework import serializers
from .models import Order, SubOrder, OrderItem, OrderStatusHistory


class OrderItemSerializer(serializers.ModelSerializer):
    product_image = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = (
            "id", "product", "variant", "product_name", "product_image", "variant_label",
            "quantity", "unit_price", "line_total",
            "measurements_snapshot", "measurements_text",
        )

    def get_product_image(self, obj):
        try:
            if obj.product:
                img = obj.product.images.filter(is_main=True).first() or obj.product.images.first()
                if img and img.image:
                    request = self.context.get("request")
                    url = img.image.url
                    return request.build_absolute_uri(url) if request else url
        except Exception:
            pass
        return None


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
    payment_info = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = (
            "id", "number", "status", "status_display",
            "payment_info",
            "currency", "subtotal", "discount_total", "shipping_cost", "total",
            "shipping_address_snapshot", "billing_address_snapshot",
            "created_at", "updated_at", "paid_at", "shipped_at", "delivered_at", "cancelled_at",
            "items", "suborders", "status_history",
        )


    def get_payment_info(self, obj):
        try:
            p = obj.payment
        except Exception:
            return None
        pm = p.payment_method if p.payment_method_id else None
        return {
            "id": p.id,
            "method": p.method,
            "method_display": p.get_method_display(),
            "amount": str(p.amount),
            "note": p.note or "",
            "payment_method": pm.id if pm else None,
            "payment_method_name": p.payment_method_name_snapshot or (pm.name if pm else None),
            "payment_method_details": p.payment_method_details_snapshot or (pm.payment_details if pm else None),
            "payment_method_instructions": p.payment_method_instructions_snapshot or (pm.instructions if pm else None),
            "payment_method_account_number": p.payment_method_account_number_snapshot or (pm.account_number if pm else None),
            "payment_method_account_name": p.payment_method_account_name_snapshot or (pm.account_name if pm else None),
        }


class CheckoutSerializer(serializers.Serializer):
    address_id = serializers.IntegerField(required=False)
    shipping_address = serializers.DictField(required=False)
    coupon_code = serializers.CharField(required=False, allow_blank=True)
    payment_method = serializers.CharField(required=False, default="virement")
    payment_method_code = serializers.CharField(required=False, allow_blank=True)
    note = serializers.CharField(required=False, allow_blank=True)
