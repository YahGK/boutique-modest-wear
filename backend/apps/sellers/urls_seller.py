from django.urls import path
from .views_seller import (
    SellerDashboardView,
    SellerProductListCreateView,
    SellerProductDetailView,
    SellerProductImageUploadView,
    SellerProductImageDeleteView,
    SellerOrderListView,
    SellerOrderDetailView,
    SellerSubscriptionView,
    SellerSubscriptionSubscribeView,
    SellerStoreView,
)

urlpatterns = [
    # Dashboard
    path("dashboard/", SellerDashboardView.as_view(), name="seller-dashboard"),

    # Produits
    path("products/", SellerProductListCreateView.as_view(), name="seller-products"),
    path("products/<int:pk>/", SellerProductDetailView.as_view(), name="seller-product-detail"),
    path("products/<int:pk>/images/", SellerProductImageUploadView.as_view(), name="seller-product-image-upload"),
    path("products/<int:pk>/images/<int:image_id>/", SellerProductImageDeleteView.as_view(), name="seller-product-image-delete"),

    # Commandes (suborders)
    path("orders/", SellerOrderListView.as_view(), name="seller-orders"),
    path("orders/<int:pk>/", SellerOrderDetailView.as_view(), name="seller-order-detail"),

    # Abonnement
    path("subscription/", SellerSubscriptionView.as_view(), name="seller-subscription"),
    path("subscription/subscribe/", SellerSubscriptionSubscribeView.as_view(), name="seller-subscription-subscribe"),

    # Boutique
    path("store/", SellerStoreView.as_view(), name="seller-store"),
]