from django.contrib import admin
from .models import Dispute, DisputeMessage, ReturnRequest


class DisputeMessageInline(admin.TabularInline):
    model = DisputeMessage
    extra = 0
    readonly_fields = ("created_at",)


@admin.register(Dispute)
class DisputeAdmin(admin.ModelAdmin):
    list_display = ("id", "subject", "type", "status", "user", "order", "created_at")
    list_filter = ("status", "type")
    search_fields = ("subject", "user__email", "order__number")
    readonly_fields = ("created_at", "updated_at", "resolved_at")
    inlines = [DisputeMessageInline]


@admin.register(DisputeMessage)
class DisputeMessageAdmin(admin.ModelAdmin):
    list_display = ("id", "dispute", "sender", "is_admin", "created_at")
    list_filter = ("is_admin",)
    search_fields = ("message", "sender__email")


@admin.register(ReturnRequest)
class ReturnRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "order_item", "user", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("user__email", "reason")