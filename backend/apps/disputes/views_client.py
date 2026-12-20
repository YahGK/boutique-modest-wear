from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order, OrderItem
from .models import Dispute, DisputeMessage, ReturnRequest
from .serializers import (
    DisputeSerializer,
    DisputeCreateSerializer,
    DisputeMessageSerializer,
    DisputeMessageCreateSerializer,
    ReturnRequestSerializer,
    ReturnRequestCreateSerializer,
)


class ClientDisputeListCreateView(APIView):
    """GET /api/disputes/ (mes litiges) + POST /api/disputes/ (ouvrir un litige)."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Dispute.objects.filter(user=request.user).select_related(
            "order", "suborder"
        ).prefetch_related("messages").order_by("-created_at")
        return Response(DisputeSerializer(qs, many=True).data)

    def post(self, request):
        ser = DisputeCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data

        # Trouver la commande du client
        order = get_object_or_404(
            Order, number=data["order_number"], user=request.user,
        )

        suborder = None
        if data.get("suborder_number"):
            suborder = order.suborders.filter(number=data["suborder_number"]).first()
            if not suborder:
                return Response(
                    {"detail": "Sous-commande introuvable dans cette commande."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        order_item = None
        if data.get("order_item_id"):
            order_item = OrderItem.objects.filter(id=data["order_item_id"], order=order).first()
            if not order_item:
                return Response(
                    {"detail": "Article introuvable dans cette commande."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        dispute = Dispute.objects.create(
            user=request.user,
            order=order,
            suborder=suborder,
            order_item=order_item,
            type=data["type"],
            subject=data["subject"],
            description=data["description"],
        )
        return Response(DisputeSerializer(dispute).data, status=status.HTTP_201_CREATED)


class ClientDisputeDetailView(APIView):
    """GET /api/disputes/<id>/ — detail + messages."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        dispute = get_object_or_404(Dispute, pk=pk, user=request.user)
        return Response(DisputeSerializer(dispute).data)


class ClientDisputeAddMessageView(APIView):
    """POST /api/disputes/<id>/messages/ — ajouter un message (client)."""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        dispute = get_object_or_404(Dispute, pk=pk, user=request.user)
        ser = DisputeMessageCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        msg = DisputeMessage.objects.create(
            dispute=dispute,
            sender=request.user,
            message=ser.validated_data["message"],
            attachment=ser.validated_data.get("attachment"),
            is_admin=False,
        )
        return Response(DisputeMessageSerializer(msg).data, status=status.HTTP_201_CREATED)


class ClientReturnRequestListCreateView(APIView):
    """GET/POST /api/returns/ — demandes de retour du client."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = ReturnRequest.objects.filter(user=request.user).select_related(
            "order_item"
        ).order_by("-created_at")
        return Response(ReturnRequestSerializer(qs, many=True).data)

    def post(self, request):
        ser = ReturnRequestCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data

        item = get_object_or_404(
            OrderItem.objects.select_related("order"),
            pk=data["order_item_id"], order__user=request.user,
        )
        rr = ReturnRequest.objects.create(
            order_item=item, user=request.user, reason=data["reason"],
        )
        return Response(ReturnRequestSerializer(rr).data, status=status.HTTP_201_CREATED)