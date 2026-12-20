from django.contrib import admin
from .models import Payment, PaymentProof


class PaymentProofInline(admin.TabularInline):
    model = PaymentProof
    extra = 0
    fields = ("file", "note", "status", "rejection_reason", "verified_by", "verified_at")
    readonly_fields = ("uploaded_at",)


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("order", "method", "amount", "created_at")
    list_filter = ("method",)
    search_fields = ("order__number",)
    inlines = [PaymentProofInline]


@admin.register(PaymentProof)
class PaymentProofAdmin(admin.ModelAdmin):
    list_display = ("payment", "status", "uploaded_at", "verified_by", "verified_at")
    list_filter = ("status", "uploaded_at")
    search_fields = ("payment__order__number",)
    readonly_fields = ("uploaded_at", "verified_at", "verified_by")