from rest_framework import serializers
from .models import Carrier, ShippingZone, ShippingMethod, Shipment, ShipmentItem, TrackingEvent


class CarrierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Carrier
        fields = ["id", "name", "code", "tracking_url_pattern", "logo", "is_active", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class ShippingZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShippingZone
        fields = ["id", "name", "countries", "regions", "is_active", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class ShippingMethodSerializer(serializers.ModelSerializer):
    carrier_name = serializers.CharField(source="carrier.name", read_only=True)
    zone_name = serializers.CharField(source="zone.name", read_only=True)

    class Meta:
        model = ShippingMethod
        fields = [
            "id", "carrier", "carrier_name", "zone", "zone_name", "name",
            "pricing_type", "flat_price", "price_per_kg", "min_weight_kg", "max_weight_kg",
            "estimated_days_min", "estimated_days_max", "is_active",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class ShippingMethodLightSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShippingMethod
        fields = [
            "id", "name", "pricing_type", "flat_price", "price_per_kg",
            "estimated_days_min", "estimated_days_max",
        ]


class ShipmentItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="order_item.product_name", read_only=True)
    suborder_number = serializers.CharField(
        source="order_item.suborder.number", read_only=True, allow_null=True,
    )

    class Meta:
        model = ShipmentItem
        fields = ["id", "order_item", "product_name", "suborder_number", "quantity"]


class TrackingEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = TrackingEvent
        fields = ["id", "shipment", "status", "location", "description", "occurred_at", "created_at"]
        read_only_fields = ["id", "created_at"]


class ShipmentSerializer(serializers.ModelSerializer):
    carrier_name = serializers.CharField(source="carrier.name", read_only=True, allow_null=True)
    carrier_code = serializers.CharField(source="carrier.code", read_only=True, allow_null=True)
    order_number = serializers.CharField(source="order.number", read_only=True)
    items = ShipmentItemSerializer(many=True, read_only=True)
    events = TrackingEventSerializer(many=True, read_only=True)
    computed_tracking_url = serializers.CharField(read_only=True)

    class Meta:
        model = Shipment
        fields = [
            "id", "number", "order", "order_number",
            "carrier", "carrier_name", "carrier_code",
            "shipping_method", "tracking_number", "tracking_url", "computed_tracking_url",
            "status", "total_weight", "shipping_cost",
            "shipped_at", "delivered_at", "notes",
            "items", "events",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "number", "order", "order_number",
            "created_at", "updated_at", "computed_tracking_url",
        ]


class ShipmentCreateSerializer(serializers.Serializer):
    order_item_ids = serializers.ListField(child=serializers.IntegerField(), min_length=1)
    carrier_id = serializers.IntegerField(required=False, allow_null=True)
    shipping_method_id = serializers.IntegerField(required=False, allow_null=True)
    tracking_number = serializers.CharField(required=False, allow_blank=True)
    shipping_cost = serializers.DecimalField(max_digits=10, decimal_places=2, required=False)
    notes = serializers.CharField(required=False, allow_blank=True)


class TrackingEventCreateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Shipment.Status.choices)
    location = serializers.CharField(required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True)
    occurred_at = serializers.DateTimeField(required=False)