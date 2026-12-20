from rest_framework import serializers
from .models import SellerStore


class SellerStoreSerializer(serializers.ModelSerializer):
    seller_name = serializers.CharField(source="seller.commercial_name", read_only=True)
    categories_detail = serializers.SerializerMethodField()

    class Meta:
        model = SellerStore
        fields = [
            "id", "seller", "seller_name", "slug", "name", "description",
            "logo", "cover_image",
            "categories", "categories_detail",
            "is_active",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "seller", "seller_name", "slug", "created_at", "updated_at", "categories_detail"]

    def get_categories_detail(self, obj):
        return [
            {"id": c.id, "name": getattr(c, "name", str(c))}
            for c in obj.categories.all()
        ]