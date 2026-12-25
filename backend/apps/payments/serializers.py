from rest_framework import serializers
from .models import Payment, PaymentProof, PaymentMethod


class PaymentProofSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = PaymentProof
        fields = ("id", "file_url", "note", "status", "status_display",
                  "rejection_reason", "uploaded_at", "verified_at")

    def get_file_url(self, obj):
        return f"/api/payments/proofs/{obj.pk}/file/"


class PaymentProofUploadSerializer(serializers.Serializer):
    file = serializers.FileField()
    note = serializers.CharField(required=False, allow_blank=True)

    def validate_file(self, f):
        max_size = 10 * 1024 * 1024
        if f.size > max_size:
            raise serializers.ValidationError("Fichier trop volumineux (max 10 Mo).")
        ext = f.name.rsplit(".", 1)[-1].lower()
        if ext not in ("jpg", "jpeg", "png", "webp", "pdf"):
            raise serializers.ValidationError("Format autoris? : jpg, png, webp, pdf.")
        return f


class PaymentSerializer(serializers.ModelSerializer):
    proofs = PaymentProofSerializer(many=True, read_only=True)
    method_display = serializers.CharField(source="get_method_display", read_only=True)

    class Meta:
        model = Payment
        fields = ("id", "method", "method_display", "amount", "note", "created_at", "proofs")


class PaymentMethodSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = PaymentMethod
        fields = (
            "id", "name", "code", "logo_url",
            "description", "instructions", "payment_details",
            "legacy_method", "account_number", "account_name", "is_active", "display_order",
        )
        read_only_fields = ("id",)

    def get_logo_url(self, obj):
        if not obj.logo:
            return None
        try:
            url = obj.logo.url
            request = self.context.get("request")
            return request.build_absolute_uri(url) if request else url
        except Exception:
            return None
