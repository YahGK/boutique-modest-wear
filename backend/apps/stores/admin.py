from django.contrib import admin
from .models import SellerStore


@admin.register(SellerStore)
class SellerStoreAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "seller", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("name", "slug", "seller__commercial_name")
    prepopulated_fields = {"slug": ("name",)}
    filter_horizontal = ("categories",)
