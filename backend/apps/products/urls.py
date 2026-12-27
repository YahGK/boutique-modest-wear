from django.urls import path
from .views import (
    CategoryListView, OccasionListView, SizeListView, ColorListView,
    ProductListView, ProductDetailView, SimilarProductsView,
)

urlpatterns = [
    path("categories/", CategoryListView.as_view(), name="product_categories"),
    path("occasions/", OccasionListView.as_view(), name="product_occasions"),
    path("sizes/", SizeListView.as_view(), name="product_sizes"),
    path("colors/", ColorListView.as_view(), name="product_colors"),
    path("", ProductListView.as_view(), name="product_list"),
    path("<slug:slug>/similar/", SimilarProductsView.as_view(), name="product_similar"),
    path("<slug:slug>/", ProductDetailView.as_view(), name="product_detail"),
]
