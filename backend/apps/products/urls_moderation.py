from django.urls import path
from .views_moderation import (
    AdminModerationListView,
    AdminModerationDetailView,
    AdminModerationApproveView,
    AdminModerationRejectView,
    AdminModerationRequestChangesView,
    AdminModerationSuspendView,
    AdminModerationHistoryView,
)

urlpatterns = [
    path("", AdminModerationListView.as_view(), name="admin-moderation-list"),
    path("<int:pk>/", AdminModerationDetailView.as_view(), name="admin-moderation-detail"),
    path("<int:pk>/approve/", AdminModerationApproveView.as_view(), name="admin-moderation-approve"),
    path("<int:pk>/reject/", AdminModerationRejectView.as_view(), name="admin-moderation-reject"),
    path("<int:pk>/request-changes/", AdminModerationRequestChangesView.as_view(), name="admin-moderation-request-changes"),
    path("<int:pk>/suspend/", AdminModerationSuspendView.as_view(), name="admin-moderation-suspend"),
    path("<int:pk>/history/", AdminModerationHistoryView.as_view(), name="admin-moderation-history"),
]