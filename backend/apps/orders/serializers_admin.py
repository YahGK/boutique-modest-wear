from rest_framework import serializers
from .models import Order, SubOrder, OrderItem


class AdminOrderItemSerializer(serializers.ModelSerializer):
    product_slug = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id", "product", "product_slug", "product_name", "variant_label",
            "quantity", "unit_price", "line_total",
            "measurements_snapshot", "measurements_text",
        ]

    def get_product_slug(self, obj):
        return getattr(obj.product, "slug", None) if obj.product_id else None


class AdminSubOrderSerializer(serializers.ModelSerializer):
    seller_name = serializers.SerializerMethodField()
    items = AdminOrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = SubOrder
        fields = [
            "id", "number", "seller", "seller_name", "status",
            "subtotal", "discount_total", "shipping_cost", "total",
            "commission_total", "seller_payout_total",
            "items",
        ]

    def get_seller_name(self, obj):
        return getattr(obj.seller, "commercial_name", None) if obj.seller_id else None


class AdminOrderListSerializer(serializers.ModelSerializer):
    user_email = serializers.SerializerMethodField()
    suborder_count = serializers.SerializerMethodField()
    payment_status = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id", "number", "status", "currency",
            "subtotal", "discount_total", "shipping_cost", "total",
            "user", "user_email",
            "suborder_count", "payment_status",
            "created_at", "paid_at", "shipped_at", "delivered_at", "cancelled_at",
        ]

    def get_user_email(self, obj):
        return getattr(obj.user, "email", None) if obj.user_id else None

    def get_suborder_count(self, obj):
        return obj.suborders.count() if hasattr(obj, "suborders") else 0

    def get_payment_status(self, obj):
        try:
            from apps.payments.models import PaymentProof
            proof = PaymentProof.objects.filter(order=obj).order_by("-id").first()
            return proof.status if proof else None
        except Exception:
            return None


class AdminOrderDetailSerializer(serializers.ModelSerializer):
    user_email = serializers.SerializerMethodField()
    suborders = AdminSubOrderSerializer(many=True, read_only=True)
    items = AdminOrderItemSerializer(many=True, read_only=True)
    payment_proofs = serializers.SerializerMethodField()
    shipments = serializers.SerializerMethodField()
    disputes = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id", "number", "status", "currency",
            "user", "user_email",
            "subtotal", "discount_total", "shipping_cost", "total",
            "shipping_address_snapshot", "billing_address_snapshot",
            "internal_note",
            "suborders", "items",
            "payment_proofs", "shipments", "disputes",
            "created_at", "paid_at", "shipped_at", "delivered_at", "cancelled_at",
        ]

    def get_user_email(self, obj):
        return getattr(obj.user, "email", None) if obj.user_id else None

    def get_payment_proofs(self, obj):
        try:
            from apps.payments.models import PaymentProof
            proofs = PaymentProof.objects.filter(order=obj).order_by("-id")
            return [
                {
                    "id": p.id,
                    "status": p.status,
                    "note": p.note,
                    "rejection_reason": getattr(p, "rejection_reason", ""),
                    "file_url": f"/payments/proofs/{p.id}/file/",
                    "verified_at": p.verified_at.isoformat() if getattr(p, "verified_at", None) else None,
                }
                for p in proofs
            ]
        except Exception:
            return []

    def get_shipments(self, obj):
        try:
            from apps.shipping.models import Shipment
            shipments = Shipment.objects.filter(order=obj).select_related("carrier").order_by("-id")
            return [
                {
                    "id": s.id,
                    "number": s.number,
                    "status": s.status,
                    "carrier": s.carrier.name if s.carrier_id else None,
                    "tracking_number": s.tracking_number,
                }
                for s in shipments
            ]
        except Exception:
            return []

    def get_disputes(self, obj):
        try:
            from apps.disputes.models import Dispute
            disputes = Dispute.objects.filter(order=obj).order_by("-id")
            return [
                {
                    "id": d.id,
                    "subject": d.subject,
                    "type": d.type,
                    "status": d.status,
                }
                for d in disputes
            ]
        except Exception:
            return []