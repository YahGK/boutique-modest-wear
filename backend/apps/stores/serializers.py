from rest_framework import serializers
from .models import SellerStore


class SellerStoreSerializer(serializers.ModelSerializer):
    products_count = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()
    reviews_avg = serializers.SerializerMethodField()
    seller_name = serializers.SerializerMethodField()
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
            "products_count", "reviews_count", "reviews_avg", "seller_name",
        ]
        read_only_fields = ["id", "seller", "seller_name", "slug", "created_at", "updated_at", "categories_detail"]

    def get_categories_detail(self, obj):
        return [
            {"id": c.id, "name": getattr(c, "name", str(c))}
            for c in obj.categories.all()
        ]

    def get_products_count(self, obj):
        try:
            return obj.seller.products.filter(is_active=True).count()
        except Exception:
            return 0

    def get_reviews_count(self, obj):
        from apps.reviews.models import Review
        try:
            return Review.objects.filter(
                product__seller=obj.seller, is_approved=True
            ).count()
        except Exception:
            return 0

    def get_reviews_avg(self, obj):
        from apps.reviews.models import Review
        from django.db.models import Avg
        try:
            r = Review.objects.filter(
                product__seller=obj.seller, is_approved=True
            ).aggregate(avg=Avg("rating"))
            return round(float(r["avg"]), 2) if r["avg"] else None
        except Exception:
            return None

    def get_seller_name(self, obj):
        try:
            return obj.seller.commercial_name
        except Exception:
            return None
