from django.urls import path
from .views import OrderListCreateView, OrderDetailView, OrderInvoiceView

urlpatterns = [
    path("", OrderListCreateView.as_view(), name="order_list"),
    path("<str:number>/invoice/", OrderInvoiceView.as_view(), name="order_invoice"),
    path("<str:number>/", OrderDetailView.as_view(), name="order_detail"),
]
