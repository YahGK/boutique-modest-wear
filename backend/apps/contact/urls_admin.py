from django.urls import path
from .views_admin import (
    AdminContactMessageListView, AdminContactMessageReplyView,
    AdminClaimListView, AdminClaimUpdateView,
)

urlpatterns = [
    path("messages/", AdminContactMessageListView.as_view(), name="admin_contact_list"),
    path("messages/<int:pk>/reply/", AdminContactMessageReplyView.as_view(), name="admin_contact_reply"),
    path("claims/", AdminClaimListView.as_view(), name="admin_claims_list"),
    path("claims/<int:pk>/", AdminClaimUpdateView.as_view(), name="admin_claim_update"),
]
