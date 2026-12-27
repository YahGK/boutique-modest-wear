from django.contrib import admin
from .models import (
    SellerLedgerEntry, SellerBalance, SellerPayout, SellerPayoutTransaction,
)


@admin.register(SellerLedgerEntry)
class SellerLedgerEntryAdmin(admin.ModelAdmin):
    list_display = ("seller", "entry_type", "amount", "related_order", "created_at")
    list_filter = ("entry_type",)
    search_fields = ("seller__commercial_name", "related_order__number")
    readonly_fields = ("created_at",)


@admin.register(SellerBalance)
class SellerBalanceAdmin(admin.ModelAdmin):
    list_display = ("seller", "pending_amount", "available_amount",
                    "total_earned", "total_paid_out", "updated_at")
    search_fields = ("seller__commercial_name",)
    readonly_fields = ("updated_at",)


@admin.register(SellerPayout)
class SellerPayoutAdmin(admin.ModelAdmin):
    list_display = ("id", "seller", "amount", "status", "requested_at", "processed_at")
    list_filter = ("status",)
    search_fields = ("seller__commercial_name",)
    readonly_fields = ("requested_at", "processed_at", "processed_by")


@admin.register(SellerPayoutTransaction)
class SellerPayoutTransactionAdmin(admin.ModelAdmin):
    list_display = ("payout", "external_reference", "paid_at")
    search_fields = ("external_reference",)
