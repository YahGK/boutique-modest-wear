from django.urls import path
from .views import WishlistListCreateView, WishlistItemDeleteView

urlpatterns = [
    path("", WishlistListCreateView.as_view(), name="wishlist_list"),
    path("<slug:product_slug>/", WishlistItemDeleteView.as_view(), name="wishlist_delete"),
]
