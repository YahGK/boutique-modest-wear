from rest_framework import serializers
from .models import PaymentProof


class AdminPaymentProofSerializer(serializers.ModelSerializer):
    order_number = serializers.SerializerMethodField()
    user_email = serializers.SerializerMethodField()
    order_total = serializers.SerializerMethodField()
    file_url = serializers.SerializerMethodField()
    verified_by_email = serializers.SerializerMethodField()

    class Meta:
        model = PaymentProof
        fields = [
            "id", "order", "order_number", "order_total",
            "user_email",
            "file", "file_url", "note", "status",
            "rejection_reason", "verified_by", "verified_by_email", "verified_at",
        ]

    def get_order_number(self, obj):
        return obj.order.number if obj.order_id else None

    def get_order_total(self, obj):
        return str(obj.order.total) if obj.order_id else None

    def get_user_email(self, obj):
        if obj.order_id and obj.order.user_id:
            return obj.order.user.email
        return None

    def get_file_url(self, obj):
        return f"/payments/proofs/{obj.id}/file/"

    def get_verified_by_email(self, obj):
        return obj.verified_by.email if obj.verified_by_id else None