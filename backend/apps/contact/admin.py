from django.contrib import admin
from .models import ContactMessage, Claim


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ("subject", "name", "email", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("name", "email", "subject")
    readonly_fields = ("created_at",)


@admin.register(Claim)
class ClaimAdmin(admin.ModelAdmin):
    list_display = ("subject", "user", "order", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("subject", "user__email", "order__number")
    readonly_fields = ("created_at", "updated_at")