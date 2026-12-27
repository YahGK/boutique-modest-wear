from django.contrib import admin
from .models import SellerApplication, SellerProfile, SellerDocument


@admin.register(SellerApplication)
class SellerApplicationAdmin(admin.ModelAdmin):
    list_display = ("commercial_name", "email", "status", "created_at")
    list_filter = ("status", "country")
    search_fields = ("commercial_name", "email", "manager_name")
    readonly_fields = ("created_at", "updated_at", "reviewed_at")
    filter_horizontal = ("desired_categories",)


@admin.register(SellerProfile)
class SellerProfileAdmin(admin.ModelAdmin):
    list_display = ("commercial_name", "user", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("commercial_name", "user__email")
    readonly_fields = ("created_at", "updated_at")


@admin.register(SellerDocument)
class SellerDocumentAdmin(admin.ModelAdmin):
    list_display = ("label", "user", "application", "uploaded_at")
    search_fields = ("label", "user__email")
    readonly_fields = ("uploaded_at",)
