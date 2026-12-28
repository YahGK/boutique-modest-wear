from django.urls import path
from .views_admin import (
    AdminStoreStatsView,
    AdminStoreReviewsView,
    AdminStoreSuspendView,
    AdminStoreReactivateView,
    AdminStoreListView,
    AdminStoreDetailView,
    AdminStoreToggleActiveView,
)

urlpatterns = [
    path("", AdminStoreListView.as_view(), name="admin-stores"),
    path("<int:pk>/", AdminStoreDetailView.as_view(), name="admin-store-detail"),
    path("<int:pk>/toggle-active/", AdminStoreToggleActiveView.as_view(), name="admin-store-toggle"),
    path("stats/", AdminStoreStatsView.as_view(), name="admin-store-stats"),
    path("<int:pk>/reviews/", AdminStoreReviewsView.as_view(), name="admin-store-reviews"),
    path("<int:pk>/suspend/", AdminStoreSuspendView.as_view(), name="admin-store-suspend"),
    path("<int:pk>/reactivate/", AdminStoreReactivateView.as_view(), name="admin-store-reactivate"),
]

# ============================================================ ADMIN STORE DETAIL ROUTES
from .views_admin import (
    AdminStoreOverviewView,
    AdminStoreStatsView,
    AdminStoreOrdersView,
    AdminStoreSubOrderDetailView,
    AdminStoreMessageView,
    AdminStoreSuspendView,
    AdminStoreActivateView,
)

urlpatterns += [
    path("<slug:slug>/overview/", AdminStoreOverviewView.as_view(), name="admin_store_overview"),
    path("<slug:slug>/stats/", AdminStoreStatsView.as_view(), name="admin_store_stats"),
    path("<slug:slug>/orders/", AdminStoreOrdersView.as_view(), name="admin_store_orders"),
    path("<slug:slug>/message/", AdminStoreMessageView.as_view(), name="admin_store_message"),
    path("<slug:slug>/suspend/", AdminStoreSuspendView.as_view(), name="admin_store_suspend"),
    path("<slug:slug>/activate/", AdminStoreActivateView.as_view(), name="admin_store_activate"),
    path("suborders/<int:pk>/", AdminStoreSubOrderDetailView.as_view(), name="admin_suborder_detail"),
]