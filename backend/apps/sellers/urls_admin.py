from django.urls import path
from .views_admin import (
    AdminSellerApplicationListView,
    AdminSellerApplicationDetailView,
    AdminSellerApplicationApproveView,
    AdminSellerApplicationRejectView,
    AdminSellerApplicationMarkInReviewView,
    AdminSellerCreateDirectView,
    AdminSellerListView,
    AdminSellerDetailView,
    AdminSellerSuspendView,
    AdminSellerReactivateView,
    AdminSellerStatsView,
    AdminSellerReviewsView,
)

urlpatterns = [
    # Applications
    path("applications/", AdminSellerApplicationListView.as_view(), name="admin-seller-applications"),
    path("applications/<int:pk>/", AdminSellerApplicationDetailView.as_view(), name="admin-seller-application-detail"),
    path("applications/<int:pk>/approve/", AdminSellerApplicationApproveView.as_view(), name="admin-seller-app-approve"),
    path("applications/<int:pk>/reject/", AdminSellerApplicationRejectView.as_view(), name="admin-seller-app-reject"),
    path("applications/<int:pk>/mark-in-review/", AdminSellerApplicationMarkInReviewView.as_view(), name="admin-seller-app-review"),

    # Create direct
    path("create/", AdminSellerCreateDirectView.as_view(), name="admin-seller-create"),

    # Sellers
    path("list/", AdminSellerListView.as_view(), name="admin-sellers-list"),
    path("stats/", AdminSellerStatsView.as_view(), name="seller-stats"),
    path("list/<int:pk>/reviews/", AdminSellerReviewsView.as_view(), name="seller-reviews"),
    path("list/<int:pk>/", AdminSellerDetailView.as_view(), name="admin-seller-detail"),
    path("list/<int:pk>/suspend/", AdminSellerSuspendView.as_view(), name="admin-seller-suspend"),
    path("list/<int:pk>/reactivate/", AdminSellerReactivateView.as_view(), name="admin-seller-reactivate"),
]