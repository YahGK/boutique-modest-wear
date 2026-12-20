import logging

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.notifications.utils import notify
from apps.payouts.services import move_pending_to_available
from apps.stock.models import StockMovement
from .models import Order
from .serializers_admin import AdminOrderListSerializer, AdminOrderDetailSerializer

logger = logging.getLogger(__name__)


def _restock_order(order):
    for item in order.items.all():
        if item.variant:
            item.variant.stock += item.quantity
            item.variant.save(update_fields=["stock"])
            StockMovement.objects.create(
                variant=item.variant, delta=item.quantity,
                reason=StockMovement.Reason.CANCEL,
                related_order=order, note=f"Annulation {order.number}",
            )


class AdminOrderListView(APIView):
    """GET /api/admin/orders/ — liste + filtres."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = Order.objects.select_related("user").prefetch_related("suborders").order_by("-created_at")

        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        if request.query_params.get("search"):
            q = request.query_params["search"]
            qs = qs.filter(Q(number__icontains=q) | Q(user__email__icontains=q))
        if request.query_params.get("date_from"):
            qs = qs.filter(created_at__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(created_at__lte=request.query_params["date_to"])

        return Response(AdminOrderListSerializer(qs[:500], many=True).data)


class AdminOrderDetailView(APIView):
    """GET /api/admin/orders/<id>/ — détail complet."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        order = get_object_or_404(
            Order.objects.select_related("user").prefetch_related(
                "suborders__items", "suborders__seller", "items__product"
            ),
            pk=pk,
        )
        return Response(AdminOrderDetailSerializer(order).data)


class AdminOrderStatusUpdateView(APIView):
    permission_classes = [IsManager]

    def patch(self, request, pk):
        try:
            order = Order.objects.get(pk=pk)
        except Order.DoesNotExist:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)

        new_status = request.data.get("status")
        note = request.data.get("note", "")
        if new_status not in dict(Order.Status.choices):
            return Response({"detail": "Statut invalide."}, status=status.HTTP_400_BAD_REQUEST)

        old_status = order.status

        if new_status in (Order.Status.ANNULEE, Order.Status.REMBOURSEE) and \
                old_status not in (Order.Status.ANNULEE, Order.Status.REMBOURSEE):
            _restock_order(order)

        now = timezone.now()
        fields = []
        if new_status == Order.Status.EXPEDIEE and not order.shipped_at:
            order.shipped_at = now
            fields.append("shipped_at")
        if new_status == Order.Status.LIVREE and not order.delivered_at:
            order.delivered_at = now
            fields.append("delivered_at")
        if new_status == Order.Status.ANNULEE and not order.cancelled_at:
            order.cancelled_at = now
            fields.append("cancelled_at")
        if fields:
            order.save(update_fields=fields)

        order.set_status(new_status, by_user=request.user, note=note)

        if new_status == Order.Status.LIVREE and old_status != Order.Status.LIVREE:
            for sub in order.suborders.filter(seller__isnull=False, seller_payout_total__gt=0):
                try:
                    move_pending_to_available(
                        sub.seller, sub.seller_payout_total,
                        order=order, suborder=sub,
                        note=f"Commande {order.number} livree",
                    )
                except Exception:
                    logger.exception("Auto-move payout echoue pour SubOrder %s", sub.number)

        notify(
            order.user, kind="order_status",
            title=f"Statut de commande : {order.get_status_display()}",
            message=f"Commande {order.number} : {order.get_status_display()}",
            link=f"/account/orders/{order.number}",
        )
        return Response({"detail": "Statut mis a jour.", "status": order.status})