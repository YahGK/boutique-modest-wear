from rest_framework import serializers
from .models import SellerApplication, SellerProfile, SellerDocument


class SellerApplicationSerializer(serializers.ModelSerializer):
    desired_categories_detail = serializers.SerializerMethodField()

    class Meta:
        model = SellerApplication
        fields = [
            "id", "applicant",
            "manager_name", "commercial_name", "email", "phone",
            "country", "city", "address", "activity_description",
            "logo", "cover_image",
            "desired_categories", "desired_categories_detail",
            "status", "rejection_reason", "internal_note",
            "reviewed_by", "reviewed_at",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "applicant", "status", "rejection_reason",
            "reviewed_by", "reviewed_at",
            "created_at", "updated_at", "desired_categories_detail",
        ]

    def get_desired_categories_detail(self, obj):
        return [
            {"id": c.id, "name": getattr(c, "name", str(c))}
            for c in obj.desired_categories.all()
        ]


class SellerProfileSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source="user.email", read_only=True)
    products_count = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()
    reviews_avg = serializers.SerializerMethodField()
    store_slug = serializers.SerializerMethodField()

    class Meta:
        model = SellerProfile
        fields = [
            "id", "user", "user_email", "application",
            "commercial_name", "manager_name", "email", "phone",
            "country", "city", "address", "description",
            "status", "suspended_at", "suspension_reason",
            "store_slug",
            "products_count", "reviews_count", "reviews_avg",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "user", "user_email", "application",
            "status", "suspended_at", "suspension_reason",
            "store_slug", "created_at", "updated_at",
        ]

    def get_store_slug(self, obj):
        try:
            return obj.store.slug
        except Exception:
            return None

    def get_products_count(self, obj):
        return obj.products.filter(is_active=True).count()

    def get_reviews_count(self, obj):
        from apps.reviews.models import Review
        return Review.objects.filter(
            product__seller=obj, is_approved=True
        ).count()

    def get_reviews_avg(self, obj):
        from apps.reviews.models import Review
        from django.db.models import Avg
        result = Review.objects.filter(
            product__seller=obj, is_approved=True
        ).aggregate(avg=Avg("rating"))
        return round(float(result["avg"]), 2) if result["avg"] else None


class SellerDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerDocument
        fields = ["id", "user", "application", "file", "label", "note", "uploaded_at"]
        read_only_fields = ["id", "user", "uploaded_at"]