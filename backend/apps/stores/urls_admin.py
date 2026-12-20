from django.urls import path
from .views_admin import (
    AdminStoreListView,
    AdminStoreDetailView,
    AdminStoreToggleActiveView,
)

urlpatterns = [
    path("", AdminStoreListView.as_view(), name="admin-stores"),
    path("<int:pk>/", AdminStoreDetailView.as_view(), name="admin-store-detail"),
    path("<int:pk>/toggle-active/", AdminStoreToggleActiveView.as_view(), name="admin-store-toggle"),
]