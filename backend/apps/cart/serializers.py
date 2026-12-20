from rest_framework import serializers
from .models import Cart, CartItem
from apps.products.models import Product, ProductVariant
from apps.accounts.models import MeasurementProfile


class CartItemSerializer(serializers.ModelSerializer):
    product_slug = serializers.CharField(source="product.slug", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    variant_label = serializers.SerializerMethodField()
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    line_total = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = CartItem
        fields = (
            "id", "product_slug", "product_name", "variant", "variant_label",
            "quantity", "unit_price", "line_total", "measurements", "added_at",
        )
        read_only_fields = ("id", "unit_price", "line_total", "added_at")

    def get_variant_label(self, obj):
        if not obj.variant:
            return ""
        return f"{obj.variant.color.name} / {obj.variant.size.name}"


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    subtotal = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    total_items = serializers.IntegerField(read_only=True)

    class Meta:
        model = Cart
        fields = ("id", "items", "subtotal", "total_items", "updated_at")


class AddToCartSerializer(serializers.Serializer):
    product_slug = serializers.CharField()
    variant_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, default=1)
    measurements = serializers.DictField(required=False)
    measurement_profile_id = serializers.IntegerField(required=False)

    def validate(self, attrs):
        try:
            product = Product.objects.get(slug=attrs["product_slug"], is_active=True)
        except Product.DoesNotExist:
            raise serializers.ValidationError({"product_slug": "Produit introuvable."})

        try:
            variant = ProductVariant.objects.get(pk=attrs["variant_id"], product=product, is_active=True)
        except ProductVariant.DoesNotExist:
            raise serializers.ValidationError({"variant_id": "Variante invalide pour ce produit."})

        if variant.stock < attrs["quantity"]:
            raise serializers.ValidationError(
                {"quantity": f"Stock insuffisant (disponible : {variant.stock})."}
            )

        # Résolution des mesures
        measurements = attrs.get("measurements") or {}
        profile_id = attrs.get("measurement_profile_id")
        user = self.context["request"].user
        if profile_id:
            try:
                profile = MeasurementProfile.objects.get(pk=profile_id, user=user)
                measurements = profile.as_snapshot()
                measurements["mode"] = "custom"
            except MeasurementProfile.DoesNotExist:
                raise serializers.ValidationError(
                    {"measurement_profile_id": "Profil introuvable."}
                )

        # ─── Détermination du mode (standard vs custom) ───
        # Si mode explicite → utiliser
        # Sinon → inférer (données présentes = custom, vide = standard)
        mode = measurements.get("mode")
        if not mode:
            has_data = any(
                measurements.get(k)
                for k in ["height_cm", "chest_cm", "waist_cm", "child_age", "child_height_cm"]
            )
            mode = "custom" if has_data else "standard"

        measurements = dict(measurements)
        measurements["mode"] = mode

        # ─── Validation des mesures (seulement si custom) ───
        if product.requires_measurements and mode == "custom":
            if measurements.get("is_child"):
                if not (measurements.get("child_age") or measurements.get("child_height_cm")):
                    raise serializers.ValidationError(
                        {"measurements": "Pour un enfant : âge ou taille en cm requis."}
                    )
            else:
                required = ["height_cm", "chest_cm", "waist_cm"]
                missing = [k for k in required if measurements.get(k) in (None, "")]
                if missing:
                    raise serializers.ValidationError(
                        {"measurements": f"Mesures manquantes : {', '.join(missing)}"}
                    )

        attrs["_product"] = product
        attrs["_variant"] = variant
        attrs["_measurements"] = measurements
        return attrs


class UpdateCartItemSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1)