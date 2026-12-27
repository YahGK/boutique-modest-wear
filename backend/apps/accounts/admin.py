from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, UserProfile, Address, MeasurementProfile


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("email", "username", "role", "is_staff", "is_suspended")
    list_filter = ("role", "is_staff", "is_superuser", "is_suspended")
    search_fields = ("email", "username", "phone")
    ordering = ("email",)
    fieldsets = UserAdmin.fieldsets + (
        ("Champs Modest Wear", {"fields": ("role", "phone", "email_verified", "is_suspended")}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Champs Modest Wear", {"fields": ("role", "phone")}),
    )


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "child_age", "child_height_cm", "updated_at")
    search_fields = ("user__email",)


@admin.register(Address)
class AddressAdmin(admin.ModelAdmin):
    list_display = ("full_name", "user", "city", "country", "is_default")
    list_filter = ("country", "is_default")
    search_fields = ("full_name", "user__email", "city", "line1")


@admin.register(MeasurementProfile)
class MeasurementProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "name", "is_child", "is_default", "updated_at")
    list_filter = ("is_child", "is_default")
    search_fields = ("user__email", "name")
