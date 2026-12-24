from rest_framework import serializers
from .models import PaymentProof


class AdminPaymentProofSerializer(serializers.ModelSerializer):
    order = serializers.IntegerField(source="payment.order_id", read_only=True)
    order_number = serializers.SerializerMethodField()
    order_status = serializers.SerializerMethodField()
    order_status_display = serializers.SerializerMethodField()
    order_total = serializers.SerializerMethodField()
    expected_amount = serializers.SerializerMethodField()
    user_email = serializers.SerializerMethodField()
    client_name = serializers.SerializerMethodField()
    method = serializers.SerializerMethodField()
    method_display = serializers.SerializerMethodField()
    shops = serializers.SerializerMethodField()
    file_url = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()
    is_pdf = serializers.SerializerMethodField()
    verified_by_email = serializers.SerializerMethodField()

    class Meta:
        model = PaymentProof
        fields = [
            "id", "order", "order_number", "order_status", "order_status_display",
            "order_total", "expected_amount",
            "user_email", "client_name",
            "method", "method_display", "shops",
            "file", "file_url", "file_name", "is_pdf",
            "note", "status", "rejection_reason",
            "verified_by", "verified_by_email", "verified_at", "uploaded_at",
        ]

    def _order(self, obj):
        try:
            return obj.payment.order
        except Exception:
            return None

    def get_order_number(self, obj):
        order = self._order(obj)
        return order.number if order else None

    def get_order_status(self, obj):
        order = self._order(obj)
        return order.status if order else None

    def get_order_status_display(self, obj):
        order = self._order(obj)
        return order.get_status_display() if order else None

    def get_order_total(self, obj):
        order = self._order(obj)
        return str(order.total) if order else None

    def get_expected_amount(self, obj):
        try:
            return str(obj.payment.amount)
        except Exception:
            return None

    def get_user_email(self, obj):
        order = self._order(obj)
        return order.user.email if order and order.user_id else None

    def get_client_name(self, obj):
        order = self._order(obj)
        if not order:
            return None
        addr = order.shipping_address_snapshot or {}
        if addr.get("full_name"):
            return addr["full_name"]
        user = order.user
        if user is not None and hasattr(user, "get_full_name"):
            full = (user.get_full_name() or "").strip()
            if full:
                return full
        return user.email if user is not None else None

    def get_method(self, obj):
        try:
            return obj.payment.method
        except Exception:
            return None

    def get_method_display(self, obj):
        try:
            return obj.payment.get_method_display()
        except Exception:
            return None

    def get_shops(self, obj):
        order = self._order(obj)
        if not order:
            return []
        out = []
        seen = set()
        for sub in order.suborders.select_related("seller").all():
            sid = sub.seller_id
            if sid in seen:
                continue
            seen.add(sid)
            if sub.seller_id and sub.seller:
                out.append({"seller_id": sid, "name": sub.seller.commercial_name})
            else:
                out.append({"seller_id": None, "name": "Maison Modest"})
        return out

    def get_file_url(self, obj):
        return f"/payments/proofs/{obj.id}/file/"

    def get_file_name(self, obj):
        name = obj.file.name if obj.file else ""
        return name.rsplit("/", 1)[-1] if name else None

    def get_is_pdf(self, obj):
        name = (obj.file.name if obj.file else "").lower()
        return name.endswith(".pdf")

    def get_verified_by_email(self, obj):
        return obj.verified_by.email if obj.verified_by_id else None
