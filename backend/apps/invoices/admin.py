from django.contrib import admin
from .models import Invoice


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("number", "kind", "order", "seller", "total", "created_at")
    list_filter = ("kind",)
    search_fields = ("number", "order__number", "seller__commercial_name")
    readonly_fields = ("number", "generated_at", "created_at", "pdf_file")