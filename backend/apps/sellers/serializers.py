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
    store_slug = serializers.SerializerMethodField()

    class Meta:
        model = SellerProfile
        fields = [
            "id", "user", "user_email", "application",
            "commercial_name", "manager_name", "email", "phone",
            "country", "city", "address", "description",
            "status", "suspended_at", "suspension_reason",
            "store_slug",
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


class SellerDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerDocument
        fields = ["id", "user", "application", "file", "label", "note", "uploaded_at"]
        read_only_fields = ["id", "user", "uploaded_at"]