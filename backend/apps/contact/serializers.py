from rest_framework import serializers
from .models import ContactMessage, Claim


class ContactMessageCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ("name", "email", "phone", "subject", "message")

    def validate_message(self, v):
        if len(v.strip()) < 10:
            raise serializers.ValidationError("Message trop court (min 10 caract?res).")
        return v


class ContactMessageSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = ContactMessage
        fields = ("id", "name", "email", "phone", "subject", "message",
                  "status", "status_display", "reply_body", "replied_at", "created_at")


class ContactReplySerializer(serializers.Serializer):
    body = serializers.CharField()

    def validate_body(self, v):
        if len(v.strip()) < 5:
            raise serializers.ValidationError("R?ponse trop courte.")
        return v


class ClaimCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Claim
        fields = ("order", "subject", "description")

    def validate(self, attrs):
        # Si l'utilisateur fournit une commande, elle doit lui appartenir
        order = attrs.get("order")
        user = self.context["request"].user
        if order and order.user_id != user.id:
            raise serializers.ValidationError({"order": "Commande introuvable."})
        return attrs


class ClaimSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    order_number = serializers.CharField(source="order.number", read_only=True, default="")

    class Meta:
        model = Claim
        fields = ("id", "order", "order_number", "subject", "description",
                  "status", "status_display", "resolution",
                  "resolved_at", "created_at", "updated_at")


class ClaimAdminSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    user_email = serializers.CharField(source="user.email", read_only=True, default="")
    order_number = serializers.CharField(source="order.number", read_only=True, default="")

    class Meta:
        model = Claim
        fields = ("id", "user_email", "order_number", "subject", "description",
                  "status", "status_display", "resolution",
                  "resolved_at", "created_at", "updated_at")
