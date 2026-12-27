from rest_framework import serializers
from .models import (
    SellerLedgerEntry, SellerBalance, SellerPayout, SellerPayoutTransaction,
)


class SellerLedgerEntrySerializer(serializers.ModelSerializer):
    entry_type_display = serializers.CharField(source="get_entry_type_display", read_only=True)
    order_number = serializers.CharField(source="related_order.number", read_only=True, default="")

    class Meta:
        model = SellerLedgerEntry
        fields = (
            "id", "entry_type", "entry_type_display", "amount", "currency",
            "related_order", "order_number", "related_suborder", "related_payout",
            "note", "created_at",
        )


class SellerBalanceSerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerBalance
        fields = ("pending_amount", "available_amount", "total_earned",
                  "total_paid_out", "updated_at")


class SellerPayoutSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    seller_name = serializers.CharField(source="seller.commercial_name", read_only=True)

    class Meta:
        model = SellerPayout
        fields = (
            "id", "seller", "seller_name", "amount", "status", "status_display",
            "note", "rejection_reason", "requested_at", "processed_at",
        )
        read_only_fields = ("id", "status", "status_display", "seller_name",
                            "rejection_reason", "requested_at", "processed_at")


class SellerPayoutCreateSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=10, decimal_places=2)
    note = serializers.CharField(required=False, allow_blank=True)


class SellerPayoutPaySerializer(serializers.Serializer):
    reference = serializers.CharField(required=False, allow_blank=True)
    note = serializers.CharField(required=False, allow_blank=True)


class SellerPayoutRejectSerializer(serializers.Serializer):
    reason = serializers.CharField()
