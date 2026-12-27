from django.contrib import admin
from .models import (
    Category, Occasion, Size, Color, Product, ProductImage, ProductVariant,
    ProductModerationHistory,
)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "parent", "is_active", "order")
    list_filter = ("is_active", "parent")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Occasion)
class OccasionAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Size)
class SizeAdmin(admin.ModelAdmin):
    list_display = ("name", "size_type", "order")
    list_filter = ("size_type",)


@admin.register(Color)
class ColorAdmin(admin.ModelAdmin):
    list_display = ("name", "hex_code")
    search_fields = ("name",)


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1
    fields = ("image", "alt_text", "is_main", "order")


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1
    fields = ("size", "color", "sku", "stock", "price_override", "is_active")
    readonly_fields = ("variant_identity",)
    show_change_link = True


class ProductModerationHistoryInline(admin.TabularInline):
    model = ProductModerationHistory
    extra = 0
    fields = ("from_status", "to_status", "changed_by", "note", "created_at")
    readonly_fields = ("from_status", "to_status", "changed_by", "note", "created_at")
    can_delete = False


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "genre", "seller", "moderation_status", "base_price",
                    "is_active", "is_featured", "total_stock")
    list_filter = ("moderation_status", "genre", "is_active", "is_featured",
                   "seller", "categories", "sleeve")
    search_fields = ("name", "slug", "short_description")
    prepopulated_fields = {"slug": ("name",)}
    filter_horizontal = ("categories", "occasions")
    inlines = [ProductImageInline, ProductVariantInline, ProductModerationHistoryInline]
    fieldsets = (
        ("Identité", {"fields": ("name", "slug", "genre", "short_description", "description")}),
        ("Vendeur", {"fields": ("seller",)}),
        ("Modération", {
            "fields": ("moderation_status", "rejection_reason",
                       "submitted_at", "approved_at", "approved_by")
        }),
        ("Catégorisation", {"fields": ("categories", "occasions", "sleeve")}),
        ("Prix", {"fields": ("base_price", "promo_price")}),
        ("Mesures / enfant", {
            "fields": ("requires_measurements", "is_child_size",
                       "child_age_min", "child_age_max")
        }),
        ("Visibilité", {"fields": ("is_active", "is_featured")}),
    )


@admin.register(ProductVariant)
class ProductVariantAdmin(admin.ModelAdmin):
    list_display = ("product", "size", "color", "stock", "sku", "is_active")
    list_filter = ("is_active", "size__size_type", "color")
    search_fields = ("product__name", "sku")
    readonly_fields = ("variant_identity",)


@admin.register(ProductModerationHistory)
class ProductModerationHistoryAdmin(admin.ModelAdmin):
    list_display = ("product", "from_status", "to_status", "changed_by", "created_at")
    list_filter = ("from_status", "to_status")
    search_fields = ("product__name", "note")
    readonly_fields = ("created_at",)
