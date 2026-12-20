from django.urls import path
from .views_client import (
    ClientDisputeListCreateView,
    ClientDisputeDetailView,
    ClientDisputeAddMessageView,
    ClientReturnRequestListCreateView,
)

urlpatterns = [
    path("", ClientDisputeListCreateView.as_view(), name="client-disputes"),
    path("<int:pk>/", ClientDisputeDetailView.as_view(), name="client-dispute-detail"),
    path("<int:pk>/messages/", ClientDisputeAddMessageView.as_view(), name="client-dispute-add-message"),
    path("returns/", ClientReturnRequestListCreateView.as_view(), name="client-returns"),
]