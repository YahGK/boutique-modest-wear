from django.urls import path
from .views import (
    ClientOrderInvoicesView,
    InvoiceDownloadView,
    SellerInvoicesView,
    AdminInvoiceListView,
)

# --- Client (inclus sous /api/) ---
urlpatterns = [
    path("orders/<str:number>/invoices/", ClientOrderInvoicesView.as_view(), name="client-order-invoices"),
    path("invoices/<int:pk>/download/", InvoiceDownloadView.as_view(), name="invoice-download"),
    path("seller/invoices/", SellerInvoicesView.as_view(), name="seller-invoices"),
    path("admin/invoices/", AdminInvoiceListView.as_view(), name="admin-invoices"),
]