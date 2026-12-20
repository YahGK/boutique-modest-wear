from django.urls import path
from .views import CartView, CartItemCreateView, CartItemDetailView

urlpatterns = [
    path("", CartView.as_view(), name="cart"),
    path("items/", CartItemCreateView.as_view(), name="cart_item_create"),
    path("items/<int:pk>/", CartItemDetailView.as_view(), name="cart_item_detail"),
]
