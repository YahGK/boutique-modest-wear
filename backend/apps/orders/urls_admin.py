from django.urls import path
from .views_admin import (
    AdminOrderListView,
    AdminOrderDetailView,
    AdminOrderStatusUpdateView,
    AdminOrdersStatsView,
    AdminOrderArchivesView,
)

urlpatterns = [
    path("", AdminOrderListView.as_view(), name="admin_orders"),
    path("stats/", AdminOrdersStatsView.as_view(), name="admin_orders_stats"),
    path("archives/", AdminOrderArchivesView.as_view(), name="admin_orders_archives"),
    path("<int:pk>/", AdminOrderDetailView.as_view(), name="admin_order_detail"),
    path("<int:pk>/status/", AdminOrderStatusUpdateView.as_view(), name="admin_order_status"),
]