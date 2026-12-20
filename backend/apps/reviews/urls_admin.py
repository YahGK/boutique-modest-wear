from django.urls import path
from .views_admin import (
    AdminReviewListView,
    AdminReviewApproveView,
    AdminReviewRejectView,
    AdminReviewDeleteView,
)

urlpatterns = [
    path("", AdminReviewListView.as_view(), name="admin-reviews-list"),
    path("<int:pk>/approve/", AdminReviewApproveView.as_view(), name="admin-review-approve"),
    path("<int:pk>/reject/", AdminReviewRejectView.as_view(), name="admin-review-reject"),
    path("<int:pk>/", AdminReviewDeleteView.as_view(), name="admin-review-delete"),
]