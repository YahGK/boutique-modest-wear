from rest_framework import serializers
from .models import Review


class ReviewAdminSerializer(serializers.ModelSerializer):
    user_email = serializers.SerializerMethodField()
    product_name = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = [
            "id", "product", "product_name",
            "user", "user_email",
            "rating", "comment", "is_approved",
            "created_at",
        ]
        read_only_fields = fields

    def get_user_email(self, obj):
        return getattr(obj.user, "email", None)

    def get_product_name(self, obj):
        return getattr(obj.product, "name", None)