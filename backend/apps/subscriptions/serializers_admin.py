from rest_framework import serializers
from .models import SubscriptionPlan, SellerSubscription, SubscriptionPayment


class SubscriptionPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionPlan
        fields = [
            "id", "name", "slug", "description", "price",
            "duration_days", "max_products", "features",
            "is_active", "order", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class SellerSubscriptionSerializer(serializers.ModelSerializer):
    seller_name = serializers.SerializerMethodField()
    plan_name = serializers.SerializerMethodField()
    plan_price = serializers.SerializerMethodField()

    class Meta:
        model = SellerSubscription
        fields = [
            "id", "seller", "seller_name",
            "plan", "plan_name", "plan_price",
            "started_at", "expires_at", "status",
            "auto_renew", "cancelled_at", "created_at",
        ]
        read_only_fields = fields

    def get_seller_name(self, obj):
        return getattr(obj.seller, "commercial_name", None)

    def get_plan_name(self, obj):
        return getattr(obj.plan, "name", None)

    def get_plan_price(self, obj):
        return str(obj.plan.price) if obj.plan_id else None


class SubscriptionPaymentSerializer(serializers.ModelSerializer):
    subscription_seller = serializers.SerializerMethodField()
    subscription_plan = serializers.SerializerMethodField()

    class Meta:
        model = SubscriptionPayment
        fields = [
            "id", "subscription",
            "subscription_seller", "subscription_plan",
            "amount", "paid_at", "reference", "note",
        ]
        read_only_fields = fields

    def get_subscription_seller(self, obj):
        return getattr(obj.subscription.seller, "commercial_name", None)

    def get_subscription_plan(self, obj):
        return getattr(obj.subscription.plan, "name", None)