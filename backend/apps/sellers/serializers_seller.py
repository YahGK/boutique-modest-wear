from decimal import Decimal

from rest_framework import serializers
from django.utils.text import slugify

from apps.products.models import Product, ProductVariant, ProductImage, Category, Occasion, Size, Color
from apps.stores.models import SellerStore
from apps.subscriptions.models import SubscriptionPlan, SellerSubscription
from apps.orders.models import SubOrder, OrderItem


# ---------- PRODUITS ----------

class SellerProductVariantSerializer(serializers.ModelSerializer):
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


class SellerProductImageSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = ("id", "image", "image_url", "alt_text", "is_main", "order")
        read_only_fields = ("id", "image_url", "order")

    def get_image_url(self, obj):
        return obj.image.url if obj.image else None


class SellerProductSerializer(serializers.ModelSerializer):
    variants = SellerProductVariantSerializer(many=True, required=False)
    images = SellerProductImageSerializer(many=True, read_only=True)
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
        read_only_fields = (
            "id", "slug", "moderation_status", "rejection_reason",
            "created_at", "updated_at", "images",
        )

    def _auto_slug(self, name, current_id=None):
        base = slugify(name or "produit")[:80] or "produit"
        slug = base
        counter = 1
        qs = Product.objects.filter(slug=slug)
        if current_id:
            qs = qs.exclude(pk=current_id)
        while qs.exists():
            slug = f"{base}-{counter}"[:90]
            counter += 1
            qs = Product.objects.filter(slug=slug)
            if current_id:
                qs = qs.exclude(pk=current_id)
        return slug

    def create(self, validated_data):
        variants = validated_data.pop("variants", [])
        cats = validated_data.pop("categories", [])
        occs = validated_data.pop("occasions", [])

        seller = self.context["seller"]
        validated_data["seller"] = seller
        # Forcé : un vendeur ne publie jamais directement
        validated_data["moderation_status"] = "pending"
        validated_data["rejection_reason"] = ""
        # Slug auto
        validated_data["slug"] = self._auto_slug(validated_data.get("name", "produit"))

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

        # Si le produit était publié/refusé/suspendu, on repasse en file
        if instance.moderation_status in ("approved", "rejected", "suspended"):
            instance.moderation_status = "pending"
            instance.rejection_reason = ""
            instance.approved_at = None
            instance.approved_by = None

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


# ---------- COMMANDES (SubOrder) ----------

class SellerOrderItemSerializer(serializers.ModelSerializer):
    product_slug = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = (
            "id", "product", "product_slug", "product_name", "variant_label",
            "quantity", "unit_price", "line_total",
            "measurements_snapshot", "measurements_text",
        )

    def get_product_slug(self, obj):
        return getattr(obj.product, "slug", None) if obj.product_id else None


class SellerSubOrderListSerializer(serializers.ModelSerializer):
    order_number = serializers.SerializerMethodField()
    customer_email = serializers.SerializerMethodField()
    items_count = serializers.SerializerMethodField()

    class Meta:
        model = SubOrder
        fields = (
            "id", "number", "status",
            "subtotal", "discount_total", "shipping_cost", "total",
            "commission_total", "seller_payout_total",
            "order_number", "customer_email", "items_count",
            "created_at",
        )
        read_only_fields = fields

    def get_order_number(self, obj):
        return obj.order.number if obj.order_id else None

    def get_customer_email(self, obj):
        if obj.order_id and obj.order.user_id:
            return obj.order.user.email
        return None

    def get_items_count(self, obj):
        return obj.items.count() if hasattr(obj, "items") else 0


class SellerSubOrderDetailSerializer(serializers.ModelSerializer):
    order_number = serializers.SerializerMethodField()
    customer_email = serializers.SerializerMethodField()
    items = SellerOrderItemSerializer(many=True, read_only=True)
    shipping_address = serializers.SerializerMethodField()

    class Meta:
        model = SubOrder
        fields = (
            "id", "number", "status",
            "subtotal", "discount_total", "shipping_cost", "total",
            "commission_total", "seller_payout_total",
            "order_number", "customer_email", "shipping_address",
            "items", "created_at",
        )
        read_only_fields = fields

    def get_order_number(self, obj):
        return obj.order.number if obj.order_id else None

    def get_customer_email(self, obj):
        if obj.order_id and obj.order.user_id:
            return obj.order.user.email
        return None

    def get_shipping_address(self, obj):
        if obj.order_id:
            return obj.order.shipping_address_snapshot
        return None


# ---------- ABONNEMENT ----------

class SellerPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionPlan
        fields = (
            "id", "name", "slug", "description", "price",
            "duration_days", "max_products", "features",
            "is_active", "order",
        )
        read_only_fields = fields


class SellerSubscriptionSerializer(serializers.ModelSerializer):
    plan_name = serializers.SerializerMethodField()
    plan_price = serializers.SerializerMethodField()

    class Meta:
        model = SellerSubscription
        fields = (
            "id", "plan", "plan_name", "plan_price",
            "started_at", "expires_at", "status", "auto_renew", "cancelled_at",
        )
        read_only_fields = fields

    def get_plan_name(self, obj):
        return getattr(obj.plan, "name", None) if obj.plan_id else None

    def get_plan_price(self, obj):
        return str(obj.plan.price) if obj.plan_id else None


# ---------- BOUTIQUE ----------

class SellerStoreSerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerStore
        fields = (
            "id", "slug", "name", "description",
            "logo", "cover_image",
            "categories", "is_active",
            "created_at", "updated_at",
        )
        read_only_fields = ("id", "slug", "is_active", "created_at", "updated_at")