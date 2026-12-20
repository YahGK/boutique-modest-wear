from django.urls import path
from .views_admin import (
    AdminCarrierListCreateView,
    AdminCarrierDetailView,
    AdminShippingZoneListCreateView,
    AdminShippingZoneDetailView,
    AdminShippingMethodListCreateView,
    AdminShippingMethodDetailView,
    AdminShipmentListCreateView,
    AdminShipmentDetailView,
    AdminShipmentAddEventView,
)

urlpatterns = [
    path("carriers/", AdminCarrierListCreateView.as_view(), name="admin-carriers"),
    path("carriers/<int:pk>/", AdminCarrierDetailView.as_view(), name="admin-carrier-detail"),

    path("zones/", AdminShippingZoneListCreateView.as_view(), name="admin-zones"),
    path("zones/<int:pk>/", AdminShippingZoneDetailView.as_view(), name="admin-zone-detail"),

    path("methods/", AdminShippingMethodListCreateView.as_view(), name="admin-methods"),
    path("methods/<int:pk>/", AdminShippingMethodDetailView.as_view(), name="admin-method-detail"),

    path("shipments/", AdminShipmentListCreateView.as_view(), name="admin-shipments"),
    path("shipments/<int:pk>/", AdminShipmentDetailView.as_view(), name="admin-shipment-detail"),
    path("shipments/<int:pk>/events/", AdminShipmentAddEventView.as_view(), name="admin-shipment-add-event"),
]