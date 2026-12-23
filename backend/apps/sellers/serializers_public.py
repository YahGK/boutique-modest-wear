from rest_framework import serializers

from .models import SellerApplication


class SellerApplicationPublicSerializer(serializers.ModelSerializer):
    """Serializer public : reçoit une candidature sans authentification."""

    class Meta:
        model = SellerApplication
        fields = (
            "commercial_name",
            "email",
            "phone",
            "city",
            "country",
            "address",
            "manager_name",
            "activity_description",
        )
        extra_kwargs = {
            "email": {"required": True},
            "commercial_name": {"required": True},
            "phone": {"required": True},
            "city": {"required": True},
            "activity_description": {"required": False},
            "address": {"required": False},
            "country": {"required": False},
            "manager_name": {"required": False},
        }

    def create(self, validated_data):
        # Statut initial forcé
        validated_data["status"] = "pending"
        return super().create(validated_data)