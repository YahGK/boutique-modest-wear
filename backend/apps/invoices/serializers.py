from rest_framework import serializers
from .models import Invoice


class InvoiceSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.number", read_only=True)
    suborder_number = serializers.CharField(source="suborder.number", read_only=True, allow_null=True)
    seller_name = serializers.CharField(source="seller.commercial_name", read_only=True, allow_null=True)
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = Invoice
        fields = [
            "id", "number", "kind",
            "order", "order_number",
            "suborder", "suborder_number",
            "seller", "seller_name",
            "subtotal", "shipping", "total",
            "commission", "seller_amount",
            "pdf_file", "download_url",
            "generated_at", "created_at",
        ]
        read_only_fields = fields

    def get_download_url(self, obj):
        if not obj.pdf_file:
            return None
        request = self.context.get("request")
        url = f"/api/invoices/{obj.id}/download/"
        return request.build_absolute_uri(url) if request else url