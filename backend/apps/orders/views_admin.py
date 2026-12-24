from django.db.models import Q, Count, Prefetch
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.notifications.utils import notify
from apps.stock.models import StockMovement
from .models import Order
from .serializers_admin import AdminOrderListSerializer, AdminOrderDetailSerializer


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
        from apps.payments.models import PaymentProof
        qs = (
            Order.objects
            .select_related("user", "payment")
            .prefetch_related(
                "suborders__seller",
                "suborders__items",
                "items",
                Prefetch(
                    "payment__proofs",
                    queryset=PaymentProof.objects.order_by("-uploaded_at", "-id"),
                ),
            )
            .order_by("-created_at")
        )

        # Exclure les commandes archivees par defaut
        if request.query_params.get("include_archived") not in ("1", "true", "True"):
            qs = qs.filter(archived_at__isnull=True)

        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        if request.query_params.get("search"):
            q = request.query_params["search"]
            qs = qs.filter(Q(number__icontains=q) | Q(user__email__icontains=q))
        if request.query_params.get("date_from"):
            qs = qs.filter(created_at__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(created_at__lte=request.query_params["date_to"])

        return Response(AdminOrderListSerializer(qs[:500], many=True, context={"request": request}).data)


class AdminOrderDetailView(APIView):
    """GET /api/admin/orders/<id>/ — détail complet."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        from apps.payments.models import PaymentProof
        order = get_object_or_404(
            Order.objects
            .select_related("user", "payment")
            .prefetch_related(
                "suborders__seller",
                "suborders__items__product__images",
                "suborders__items__product__categories",
                "suborders__items__product__occasions",
                "suborders__items__variant__size",
                "suborders__items__variant__color",
                "items__product__images",
                "items__variant__size",
                "items__variant__color",
                "status_history__changed_by",
                Prefetch(
                    "payment__proofs",
                    queryset=PaymentProof.objects.order_by("-uploaded_at", "-id"),
                ),
            ),
            pk=pk,
        )
        return Response(AdminOrderDetailSerializer(order, context={"request": request}).data)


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

        notify(
            order.user, kind="order_status",
            title=f"Statut de commande : {order.get_status_display()}",
            message=f"Commande {order.number} : {order.get_status_display()}",
            link=f"/account/orders/{order.number}",
        )
        return Response({"detail": "Statut mis a jour.", "status": order.status})


# ═══════════════════════════════════════════════════════════════════════
#  Stats commandes — KPI cards + badges onglets
# ═══════════════════════════════════════════════════════════════════════

from datetime import timedelta
from django.utils import timezone
from rest_framework.response import Response as _R


class AdminOrdersStatsView(APIView):
    """GET /api/admin/orders/stats/"""
    permission_classes = [IsManager]

    def get(self, request):
        active_qs = Order.objects.filter(archived_at__isnull=True)
        archived_qs = Order.objects.filter(archived_at__isnull=False)
        by_status = dict(active_qs.values_list("status").annotate(n=Count("id")))
        total = active_qs.count()
        archived_total = archived_qs.count()
        now = timezone.now()
        last_7d = active_qs.filter(created_at__gte=now - timedelta(days=7)).count()

        return Response({
            "total": total,
            "archived_total": archived_total,
            "by_status": by_status,
            "last_7d": last_7d,
            "to_pickup": by_status.get("paiement_verifie", 0) + by_status.get("en_preparation", 0),
            "to_process": (
                by_status.get("en_attente_paiement", 0)
                + by_status.get("preuve_envoyee", 0)
            ),
        })


class AdminOrderArchivesView(APIView):
    """GET /api/admin/orders/archives/ — commandes archivees + filtres."""
    permission_classes = [IsManager]

    def get(self, request):
        from apps.payments.models import PaymentProof
        qs = (
            Order.objects
            .filter(archived_at__isnull=False)
            .select_related("user", "payment")
            .prefetch_related(
                "suborders__seller",
                "suborders__items",
                "items",
                Prefetch(
                    "payment__proofs",
                    queryset=PaymentProof.objects.order_by("-uploaded_at", "-id"),
                ),
            )
            .order_by("-archived_at")
        )

        search = (request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(number__icontains=search)
                | Q(user__email__icontains=search)
                | Q(shipping_address_snapshot__full_name__icontains=search)
                | Q(shipping_address_snapshot__phone__icontains=search)
            )

        date_from = request.query_params.get("date_from")
        if date_from:
            qs = qs.filter(archived_at__date__gte=date_from)
        date_to = request.query_params.get("date_to")
        if date_to:
            qs = qs.filter(archived_at__date__lte=date_to)

        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except ValueError:
            page = 1
        try:
            page_size = max(1, min(100, int(request.query_params.get("page_size", 25))))
        except ValueError:
            page_size = 25

        total = qs.count()
        start = (page - 1) * page_size
        slice_qs = qs[start:start + page_size]

        return Response({
            "count": total,
            "page": page,
            "page_size": page_size,
            "results": AdminOrderListSerializer(slice_qs, many=True, context={"request": request}).data,
        })
