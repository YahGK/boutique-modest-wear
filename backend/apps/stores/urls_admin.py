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