from django.urls import path
from .views_admin import (
    AdminOrderListView,
    AdminOrderDetailView,
    AdminOrderStatusUpdateView,
    AdminOrdersStatsView,
    AdminOrderArchivesView,
    AdminCustomerDossierView,
    AdminClientsWithOrdersView,
)

urlpatterns = [
    path("", AdminOrderListView.as_view(), name="admin_orders"),
    path("stats/", AdminOrdersStatsView.as_view(), name="admin_orders_stats"),
    path("archives/", AdminOrderArchivesView.as_view(), name="admin_orders_archives"),
    path("customer/<int:user_id>/dossier/", AdminCustomerDossierView.as_view(), name="admin_customer_dossier"),
    path("clients-with-orders/", AdminClientsWithOrdersView.as_view(), name="admin_clients_with_orders"),
    path("<int:pk>/", AdminOrderDetailView.as_view(), name="admin_order_detail"),
    path("<int:pk>/status/", AdminOrderStatusUpdateView.as_view(), name="admin_order_status"),
]