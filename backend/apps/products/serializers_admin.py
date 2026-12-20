from rest_framework import serializers
from .models import Product, ProductVariant, ProductImage, Category, Occasion, Size, Color


class AdminProductVariantSerializer(serializers.ModelSerializer):
    size_id = serializers.PrimaryKeyRelatedField(
        queryset=Size.objects.all(), source="size", write_only=True, required=False
    )
    color_id = serializers.PrimaryKeyRelatedField(
        queryset=Color.objects.all(), source="color", write_only=True, required=False
    )
    size_name = serializers.CharField(source="size.name", read_only=True)
    color_name = serializers.CharField(source="color.name", read_only=True)

    class Meta:
        model = ProductVariant
        fields = ("id", "size_id", "color_id", "size_name", "color_name",
                  "sku", "stock", "price_override", "is_active")
        read_only_fields = ("id", "sku")


class AdminProductImageSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ("id", "image", "image_url", "alt_text", "is_main", "order")
        read_only_fields = ("id", "image_url", "order")

    def get_image_url(self, obj):
        if obj.image:
            return obj.image.url
        return None


class AdminProductSerializer(serializers.ModelSerializer):
    variants = AdminProductVariantSerializer(many=True, required=False)
    images = AdminProductImageSerializer(many=True, read_only=True)
    category_ids = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), source="categories",
        write_only=True, many=True, required=False,
    )
    occasion_ids = serializers.PrimaryKeyRelatedField(
        queryset=Occasion.objects.all(), source="occasions",
        write_only=True, many=True, required=False,
    )

    class Meta:
        model = Product
        fields = (
            "id", "name", "slug", "description", "short_description",
            "genre", "sleeve", "base_price", "promo_price",
            "requires_measurements", "is_child_size",
            "child_age_min", "child_age_max",
            "is_active", "is_featured",
            "moderation_status", "rejection_reason",
            "category_ids", "occasion_ids", "variants", "images",
            "created_at", "updated_at",
        )
        read_only_fields = ("id", "slug", "created_at", "updated_at")

    def create(self, validated_data):
        variants = validated_data.pop("variants", [])
        cats = validated_data.pop("categories", [])
        occs = validated_data.pop("occasions", [])
        product = Product.objects.create(**validated_data)
        product.categories.set(cats)
        product.occasions.set(occs)
        for v in variants:
            ProductVariant.objects.create(product=product, **v)
        return product

    def update(self, instance, validated_data):
        variants = validated_data.pop("variants", None)
        cats = validated_data.pop("categories", None)
        occs = validated_data.pop("occasions", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        if cats is not None:
            instance.categories.set(cats)
        if occs is not None:
            instance.occasions.set(occs)
        if variants is not None:
            instance.variants.all().delete()
            for v in variants:
                ProductVariant.objects.create(product=instance, **v)
        return instance