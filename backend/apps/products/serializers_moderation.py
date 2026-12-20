from rest_framework import serializers
from .models import Product, ProductModerationHistory, ProductImage


class ModerationImageSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ["id", "image_url", "is_main"]

    def get_image_url(self, obj):
        return obj.image.url if obj.image else None


class ProductModerationHistorySerializer(serializers.ModelSerializer):
    changed_by_email = serializers.SerializerMethodField()

    class Meta:
        model = ProductModerationHistory
        fields = [
            "id", "product", "from_status", "to_status",
            "changed_by", "changed_by_email", "note", "created_at",
        ]
        read_only_fields = fields

    def get_changed_by_email(self, obj):
        if obj.changed_by_id and getattr(obj.changed_by, "email", None):
            return obj.changed_by.email
        return None


class ProductModerationSerializer(serializers.ModelSerializer):
    seller_name = serializers.SerializerMethodField()
    history = serializers.SerializerMethodField()
    images = ModerationImageSerializer(many=True, read_only=True)

    class Meta:
        model = Product
        fields = [
            "id", "name", "slug", "base_price", "promo_price", "description", "genre", "sleeve",
            "moderation_status", "rejection_reason",
            "seller", "seller_name",
            "approved_at", "approved_by",
            "submitted_at",
            "created_at", "updated_at", "history", "images",
        ]
        read_only_fields = fields

    def get_seller_name(self, obj):
        if obj.seller_id and getattr(obj.seller, "commercial_name", None):
            return obj.seller.commercial_name
        return None

    def get_history(self, obj):
        qs = ProductModerationHistory.objects.filter(product=obj).select_related("changed_by").order_by("-created_at")
        return ProductModerationHistorySerializer(qs, many=True).data