from django.urls import path
from .views import ContactMessageCreateView, ClaimListCreateView

urlpatterns = [
    path("messages/", ContactMessageCreateView.as_view(), name="contact_message_create"),
    path("claims/", ClaimListCreateView.as_view(), name="claim_list_create"),
]
