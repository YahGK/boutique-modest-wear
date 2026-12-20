from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.orders.models import OrderItem
from .models import Carrier, ShippingZone, ShippingMethod, Shipment
from .serializers import (
    CarrierSerializer,
    ShippingZoneSerializer,
    ShippingMethodSerializer,
    ShipmentSerializer,
    ShipmentCreateSerializer,
    TrackingEventCreateSerializer,
)
from .services import add_tracking_event, create_shipment


# ------------------------------------------------------------- CARRIERS
class AdminCarrierListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = Carrier.objects.all().order_by("name")
        return Response(CarrierSerializer(qs, many=True).data)

    def post(self, request):
        ser = CarrierSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        carrier = ser.save()
        return Response(CarrierSerializer(carrier).data, status=status.HTTP_201_CREATED)


class AdminCarrierDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk):
        c = get_object_or_404(Carrier, pk=pk)
        return Response(CarrierSerializer(c).data)

    def patch(self, request, pk):
        c = get_object_or_404(Carrier, pk=pk)
        ser = CarrierSerializer(c, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(CarrierSerializer(c).data)

    def delete(self, request, pk):
        c = get_object_or_404(Carrier, pk=pk)
        c.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------- ZONES
class AdminShippingZoneListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = ShippingZone.objects.all().order_by("name")
        return Response(ShippingZoneSerializer(qs, many=True).data)

    def post(self, request):
        ser = ShippingZoneSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        zone = ser.save()
        return Response(ShippingZoneSerializer(zone).data, status=status.HTTP_201_CREATED)


class AdminShippingZoneDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk):
        z = get_object_or_404(ShippingZone, pk=pk)
        return Response(ShippingZoneSerializer(z).data)

    def patch(self, request, pk):
        z = get_object_or_404(ShippingZone, pk=pk)
        ser = ShippingZoneSerializer(z, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ShippingZoneSerializer(z).data)

    def delete(self, request, pk):
        z = get_object_or_404(ShippingZone, pk=pk)
        z.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------- METHODS
class AdminShippingMethodListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = ShippingMethod.objects.select_related("carrier", "zone").all().order_by("carrier__name", "name")
        return Response(ShippingMethodSerializer(qs, many=True).data)

    def post(self, request):
        ser = ShippingMethodSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        m = ser.save()
        return Response(ShippingMethodSerializer(m).data, status=status.HTTP_201_CREATED)


class AdminShippingMethodDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk):
        m = get_object_or_404(ShippingMethod, pk=pk)
        return Response(ShippingMethodSerializer(m).data)

    def patch(self, request, pk):
        m = get_object_or_404(ShippingMethod, pk=pk)
        ser = ShippingMethodSerializer(m, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ShippingMethodSerializer(m).data)

    def delete(self, request, pk):
        m = get_object_or_404(ShippingMethod, pk=pk)
        m.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------- SHIPMENTS
class AdminShipmentListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = (
            Shipment.objects
            .select_related("order", "carrier", "shipping_method")
            .prefetch_related("items", "events")
        )

        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)

        order_number = request.query_params.get("order")
        if order_number:
            qs = qs.filter(order__number=order_number)

        carrier_id = request.query_params.get("carrier")
        if carrier_id:
            qs = qs.filter(carrier_id=carrier_id)

        return Response(ShipmentSerializer(qs, many=True).data)

    def post(self, request):
        ser = ShipmentCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data

        items = list(OrderItem.objects.select_related("order").filter(id__in=data["order_item_ids"]))
        if len(items) != len(data["order_item_ids"]):
            return Response(
                {"detail": "Un ou plusieurs articles introuvables."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order_ids = {it.order_id for it in items}
        if len(order_ids) != 1:
            return Response(
                {"detail": "Tous les articles doivent appartenir à la même commande."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        order = items[0].order

        carrier = None
        if data.get("carrier_id"):
            carrier = get_object_or_404(Carrier, pk=data["carrier_id"])

        method = None
        if data.get("shipping_method_id"):
            method = get_object_or_404(ShippingMethod, pk=data["shipping_method_id"])

        shipment = create_shipment(
            order=order,
            order_items=items,
            carrier=carrier,
            shipping_method=method,
            tracking_number=data.get("tracking_number", ""),
            shipping_cost=data.get("shipping_cost"),
            created_by=request.user,
            notes=data.get("notes", ""),
        )
        return Response(ShipmentSerializer(shipment).data, status=status.HTTP_201_CREATED)


class AdminShipmentDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk):
        s = get_object_or_404(
            Shipment.objects.select_related("order", "carrier").prefetch_related("items", "events"),
            pk=pk,
        )
        return Response(ShipmentSerializer(s).data)

    def patch(self, request, pk):
        s = get_object_or_404(Shipment, pk=pk)
        allowed = {"tracking_number", "tracking_url", "shipping_cost", "carrier", "shipping_method", "notes"}
        data = {k: v for k, v in request.data.items() if k in allowed}
        ser = ShipmentSerializer(s, data=data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ShipmentSerializer(s).data)

    def delete(self, request, pk):
        s = get_object_or_404(Shipment, pk=pk)
        s.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminShipmentAddEventView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk):
        s = get_object_or_404(Shipment, pk=pk)
        ser = TrackingEventCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data

        event = add_tracking_event(
            shipment=s,
            status=data["status"],
            location=data.get("location", ""),
            description=data.get("description", ""),
            occurred_at=data.get("occurred_at"),
        )
        return Response(
            {"detail": "Événement ajouté.", "shipment_status": s.status, "event_id": event.id},
            status=status.HTTP_201_CREATED,
        )