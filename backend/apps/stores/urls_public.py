from django.urls import path

from .views_public import StorePublicListView, StorePublicDetailView

urlpatterns = [
    path("", StorePublicListView.as_view(), name="public-stores"),
    path("<slug:slug>/", StorePublicDetailView.as_view(), name="public-store-detail"),
]