from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order
from .models import Shipment
from .serializers import ShipmentSerializer


class ClientOrderShipmentsView(APIView):
    """GET /api/orders/<number>/shipments/ — expéditions d'une commande du client connecté."""
    permission_classes = [IsAuthenticated]

    def get(self, request, number):
        order = get_object_or_404(Order, number=number, user=request.user)
        qs = (
            Shipment.objects
            .filter(order=order)
            .select_related("carrier", "shipping_method")
            .prefetch_related("items", "events")
        )
        return Response(ShipmentSerializer(qs, many=True).data)