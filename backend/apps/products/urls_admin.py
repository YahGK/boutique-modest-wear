from django.urls import path
from .views_admin import (
    AdminProductListCreateView,
    AdminProductDetailView,
    AdminProductImageUploadView,
    AdminProductImageDeleteView,
    AdminBulkDeleteProductsView,
    AdminBulkSuspendProductsView,
)

urlpatterns = [
    path("", AdminProductListCreateView.as_view(), name="admin_products"),
    path("bulk-delete/", AdminBulkDeleteProductsView.as_view(), name="admin_products_bulk_delete"),
    path("bulk-suspend/", AdminBulkSuspendProductsView.as_view(), name="admin_products_bulk_suspend"),
    path("<int:pk>/", AdminProductDetailView.as_view(), name="admin_product_detail"),
    path("<int:pk>/images/", AdminProductImageUploadView.as_view(), name="admin_product_image_upload"),
    path("<int:pk>/images/<int:image_id>/", AdminProductImageDeleteView.as_view(), name="admin_product_image_delete"),
]