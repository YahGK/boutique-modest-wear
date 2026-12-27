from django.urls import path
from .views import (
    ProfileView,
    AddressListCreateView, AddressDetailView,
    MeasurementProfileListCreateView, MeasurementProfileDetailView,
)

urlpatterns = [
    path("profile/", ProfileView.as_view(), name="account_profile"),
    path("addresses/", AddressListCreateView.as_view(), name="account_addresses"),
    path("addresses/<int:pk>/", AddressDetailView.as_view(), name="account_address_detail"),
    path("measurements/", MeasurementProfileListCreateView.as_view(), name="account_measurements"),
    path("measurements/<int:pk>/", MeasurementProfileDetailView.as_view(), name="account_measurement_detail"),
]
