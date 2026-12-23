from django.urls import path

from .views_public import SellerApplicationCreateView

urlpatterns = [
    path("", SellerApplicationCreateView.as_view(), name="public-seller-application-create"),
]