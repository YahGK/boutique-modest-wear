from rest_framework import serializers
from .models import Category, Occasion, Size, Color, Product, ProductImage, ProductVariant
from .seller_serializer_mixin import SellerInfoMixin


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "slug", "description", "image", "parent", "order")


class OccasionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Occasion
        fields = ("id", "name", "slug")


class SizeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Size
        fields = ("id", "name", "size_type", "order")


class ColorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Color
        fields = ("id", "name", "hex_code")


class ProductImageSerializer(SellerInfoMixin, serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ("id", "image", "alt_text", "is_main", "order")


class ProductVariantSerializer(SellerInfoMixin, serializers.ModelSerializer):
    size = SizeSerializer(read_only=True)
    color = ColorSerializer(read_only=True)
    effective_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = ("id", "size", "color", "sku", "stock", "in_stock",
                  "price_override", "effective_price", "is_active")

    def get_in_stock(self, obj):
        return obj.stock > 0 and obj.is_active


class ProductListSerializer(SellerInfoMixin, serializers.ModelSerializer):
    main_image = serializers.SerializerMethodField()
    effective_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    categories = CategorySerializer(many=True, read_only=True)
    in_stock = serializers.SerializerMethodField()
    rating_avg = serializers.SerializerMethodField()
    rating_count = serializers.SerializerMethodField()
    seller_name = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id", "name", "slug", "short_description", "genre",
            "seller", "seller_name", "moderation_status",
            "base_price", "promo_price", "effective_price",
            "main_image", "in_stock", "is_featured", "is_child_size",
            "child_age_min", "child_age_max", "categories",
            "rating_avg", "rating_count", "created_at",
        )

    def get_main_image(self, obj):
        images = list(obj.images.all())
        if not images:
            return None
        main = next((img for img in images if img.is_main), images[0])
        url = main.image.url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request else url

    def get_in_stock(self, obj):
        return any(v.stock > 0 and v.is_active for v in obj.variants.all())

    def get_rating_avg(self, obj):
        ratings = [r.rating for r in obj.reviews.all() if r.is_approved]
        return round(sum(ratings) / len(ratings), 2) if ratings else None

    def get_rating_count(self, obj):
        return sum(1 for r in obj.reviews.all() if r.is_approved)

    def get_seller_name(self, obj):
        return obj.seller.commercial_name if obj.seller else "Maison Modest"


class ProductDetailSerializer(SellerInfoMixin, serializers.ModelSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    variants = serializers.SerializerMethodField()
    categories = CategorySerializer(many=True, read_only=True)
    occasions = OccasionSerializer(many=True, read_only=True)
    effective_price = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    rating_avg = serializers.SerializerMethodField()
    rating_count = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()
    seller_name = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id", "name", "slug", "description", "short_description",
            "genre", "sleeve", "seller", "seller_name", "moderation_status",
            "categories", "occasions",
            "base_price", "promo_price", "effective_price",
            "requires_measurements", "is_child_size", "child_age_min", "child_age_max",
            "is_active", "is_featured",
            "images", "variants",
            "rating_avg", "rating_count", "in_stock",
            "created_at", "updated_at",
        )

    def get_variants(self, obj):
        active = [v for v in obj.variants.all() if v.is_active]
        return ProductVariantSerializer(active, many=True).data

    def get_rating_avg(self, obj):
        ratings = [r.rating for r in obj.reviews.all() if r.is_approved]
        return round(sum(ratings) / len(ratings), 2) if ratings else None

    def get_rating_count(self, obj):
        return sum(1 for r in obj.reviews.all() if r.is_approved)

    def get_in_stock(self, obj):
        return any(v.stock > 0 and v.is_active for v in obj.variants.all())

    def get_seller_name(self, obj):
        return obj.seller.commercial_name if obj.seller else "Maison Modest"

