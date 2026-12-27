from rest_framework import serializers

from .models import SellerApplication


class SellerApplicationPublicSerializer(serializers.ModelSerializer):
    """Serializer public : recoit une candidature sans authentification."""

    terms_accepted = serializers.BooleanField(required=True)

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
            "terms_accepted",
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

    def validate_terms_accepted(self, value):
        if not value:
            raise serializers.ValidationError(
                "Vous devez accepter les conditions generales avant d'envoyer."
            )
        return value

    def create(self, validated_data):
        validated_data["status"] = "pending"
        return super().create(validated_data)
