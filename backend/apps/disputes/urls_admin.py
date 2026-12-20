from django.urls import path
from .views_admin import (
    AdminDisputeListView,
    AdminDisputeDetailView,
    AdminDisputeAddMessageView,
    AdminDisputeResolveView,
    AdminReturnRequestListView,
    AdminReturnRequestUpdateView,
)

urlpatterns = [
    path("", AdminDisputeListView.as_view(), name="admin-disputes"),
    path("<int:pk>/", AdminDisputeDetailView.as_view(), name="admin-dispute-detail"),
    path("<int:pk>/messages/", AdminDisputeAddMessageView.as_view(), name="admin-dispute-add-message"),
    path("<int:pk>/resolve/", AdminDisputeResolveView.as_view(), name="admin-dispute-resolve"),
    path("returns/", AdminReturnRequestListView.as_view(), name="admin-returns"),
    path("returns/<int:pk>/", AdminReturnRequestUpdateView.as_view(), name="admin-return-update"),
]