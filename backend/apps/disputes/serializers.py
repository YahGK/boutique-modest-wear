from rest_framework import serializers
from .models import Dispute, DisputeMessage, ReturnRequest


class DisputeMessageSerializer(serializers.ModelSerializer):
    sender_email = serializers.CharField(source="sender.email", read_only=True)

    class Meta:
        model = DisputeMessage
        fields = ["id", "dispute", "sender", "sender_email", "message", "is_admin", "attachment", "created_at"]
        read_only_fields = ["id", "dispute", "sender", "sender_email", "is_admin", "created_at"]


class DisputeSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source="user.email", read_only=True)
    order_number = serializers.CharField(source="order.number", read_only=True)
    suborder_number = serializers.CharField(source="suborder.number", read_only=True, allow_null=True)
    messages = DisputeMessageSerializer(many=True, read_only=True)

    class Meta:
        model = Dispute
        fields = [
            "id", "user", "user_email", "order", "order_number",
            "suborder", "suborder_number", "order_item",
            "type", "status", "subject", "description",
            "resolution", "resolution_note", "refund_amount",
            "resolved_at", "resolved_by", "messages",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "user", "user_email", "order", "order_number",
            "suborder_number", "status", "resolution", "resolution_note",
            "refund_amount", "resolved_at", "resolved_by",
            "messages", "created_at", "updated_at",
        ]


class DisputeCreateSerializer(serializers.Serializer):
    order_number = serializers.CharField()
    suborder_number = serializers.CharField(required=False, allow_blank=True)
    order_item_id = serializers.IntegerField(required=False, allow_null=True)
    type = serializers.ChoiceField(choices=Dispute.Type.choices)
    subject = serializers.CharField(max_length=200)
    description = serializers.CharField()


class DisputeMessageCreateSerializer(serializers.Serializer):
    message = serializers.CharField()
    attachment = serializers.FileField(required=False, allow_null=True)


class DisputeAdminUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Dispute.Status.choices, required=False)
    resolution = serializers.ChoiceField(choices=Dispute.Resolution.choices, required=False, allow_blank=True)
    resolution_note = serializers.CharField(required=False, allow_blank=True)


class ReturnRequestSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source="user.email", read_only=True)
    product_name = serializers.CharField(source="order_item.product_name", read_only=True)

    class Meta:
        model = ReturnRequest
        fields = [
            "id", "dispute", "order_item", "product_name",
            "user", "user_email", "reason", "status",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "user", "user_email", "product_name", "status", "created_at", "updated_at"]


class ReturnRequestCreateSerializer(serializers.Serializer):
    order_item_id = serializers.IntegerField()
    reason = serializers.CharField()