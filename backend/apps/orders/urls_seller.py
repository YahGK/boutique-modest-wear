from django.urls import path
from .views_seller import SellerSubOrderStatusView

urlpatterns = [
    path("<int:pk>/status/", SellerSubOrderStatusView.as_view(), name="seller-suborder-status"),
]