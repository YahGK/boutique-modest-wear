from django.urls import path
from .views_client import ClientOrderShipmentsView

urlpatterns = [
    path("<str:number>/shipments/", ClientOrderShipmentsView.as_view(), name="client-order-shipments"),
]