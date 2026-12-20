from rest_framework import serializers
from .models import CommissionRule, Commission


class CommissionRuleSerializer(serializers.ModelSerializer):
    category_name = serializers.SerializerMethodField()
    seller_name = serializers.SerializerMethodField()

    class Meta:
        model = CommissionRule
        fields = [
            "id", "name", "description", "rule_type",
            "rate_percent", "fixed_amount",
            "category", "category_name",
            "seller", "seller_name",
            "priority", "valid_from", "valid_to", "is_active",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at", "category_name", "seller_name"]

    def get_category_name(self, obj):
        if obj.category_id and getattr(obj.category, "name", None):
            return obj.category.name
        return None

    def get_seller_name(self, obj):
        if obj.seller_id and getattr(obj.seller, "commercial_name", None):
            return obj.seller.commercial_name
        return None


class CommissionSerializer(serializers.ModelSerializer):
    order_number = serializers.SerializerMethodField()
    suborder_number = serializers.SerializerMethodField()
    seller_name = serializers.SerializerMethodField()
    rule_name = serializers.SerializerMethodField()

    class Meta:
        model = Commission
        fields = [
            "id", "order", "order_number",
            "suborder", "suborder_number",
            "seller", "seller_name",
            "rule", "rule_name",
            "base_amount", "rate_applied", "fixed_applied", "amount",
            "note", "created_at",
        ]
        read_only_fields = fields

    def get_order_number(self, obj):
        return getattr(obj.order, "number", None)

    def get_suborder_number(self, obj):
        return getattr(obj.suborder, "number", None) if obj.suborder_id else None

    def get_seller_name(self, obj):
        return getattr(obj.seller, "commercial_name", None)

    def get_rule_name(self, obj):
        return getattr(obj.rule, "name", None) if obj.rule_id else None