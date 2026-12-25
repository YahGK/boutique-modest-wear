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


# ═══════════════════════════════════════════════════════════════════════
#  Dossier client — Historique complet (commandes + paiements + litiges)
# ═══════════════════════════════════════════════════════════════════════

class AdminCustomerDossierView(APIView):
    """
    GET /api/admin/orders/customer/<int:user_id>/dossier/
    Paramètres optionnels:
      - search: nom/email/téléphone ou n° de commande
      - date_from, date_to (YYYY-MM-DD) : filtre les commandes par date de création
      - store : nom de boutique (filtre sur les suborders)
      - price_min, price_max : filtre sur le total de la commande
    Retourne: user, stats, orders (avec suborders/items/proofs), payments, disputes.
    """
    permission_classes = [IsManager]

    def get(self, request, user_id):
        from django.contrib.auth import get_user_model
        from django.db.models import Q, Sum, Count, Prefetch
        from django.utils.dateparse import parse_date
        from apps.payments.models import PaymentProof

        User = get_user_model()
        user = get_object_or_404(User, pk=user_id)

        # ── Params filtres ─────────────────────────────────────────
        search = (request.query_params.get("search") or "").strip()
        date_from = parse_date(request.query_params.get("date_from") or "")
        date_to = parse_date(request.query_params.get("date_to") or "")
        store_q = (request.query_params.get("store") or "").strip()
        price_min = request.query_params.get("price_min")
        price_max = request.query_params.get("price_max")

        # ── Requête de base (toutes les commandes du client, archivées incluses)
        orders_qs = (
            Order.objects
            .filter(user=user)
            .select_related("user", "payment")
            .prefetch_related(
                "suborders__seller",
                "suborders__items__product__images",
                "suborders__items__variant__size",
                "suborders__items__variant__color",
                "suborders__items__product__categories",
                "suborders__items__product__occasions",
                "items",
                Prefetch(
                    "payment__proofs",
                    queryset=PaymentProof.objects.order_by("-uploaded_at", "-id"),
                ),
                "disputes",
            )
            .order_by("-created_at")
        )

        if date_from:
            orders_qs = orders_qs.filter(created_at__date__gte=date_from)
        if date_to:
            orders_qs = orders_qs.filter(created_at__date__lte=date_to)
        if price_min:
            try: orders_qs = orders_qs.filter(total__gte=price_min)
            except Exception: pass
        if price_max:
            try: orders_qs = orders_qs.filter(total__lte=price_max)
            except Exception: pass
        if store_q:
            orders_qs = orders_qs.filter(
                suborders__seller__commercial_name__icontains=store_q
            ).distinct()
        if search:
            orders_qs = orders_qs.filter(
                Q(number__icontains=search)
                | Q(shipping_address_snapshot__full_name__icontains=search)
                | Q(user__email__icontains=search)
            )

        orders = list(orders_qs)

        # ── Stats globales (sur toutes les commandes du user, sans filtre)
        all_orders = Order.objects.filter(user=user)
        stats = all_orders.aggregate(
            total_orders=Count("id"),
            total_spent=Sum("total"),
        )
        total_orders = stats["total_orders"] or 0
        total_spent = stats["total_spent"] or 0

        delivered_count = all_orders.filter(status="livree").count()
        pending_payment_count = all_orders.filter(status__in=["en_attente_paiement", "preuve_envoyee"]).count()
        archived_count = all_orders.filter(archived_at__isnull=False).count()

        # ── Litiges du client
        disputes_qs = []
        try:
            from apps.disputes.models import Dispute
            for d in Dispute.objects.filter(user=user).select_related("order").order_by("-created_at"):
                disputes_qs.append({
                    "id": d.id,
                    "order_id": d.order_id,
                    "order_number": d.order.number if d.order_id else None,
                    "type": d.type,
                    "type_display": d.get_type_display() if hasattr(d, "get_type_display") else d.type,
                    "status": d.status,
                    "status_display": d.get_status_display() if hasattr(d, "get_status_display") else d.status,
                    "subject": d.subject,
                    "description": d.description,
                    "resolution": d.resolution,
                    "resolution_note": d.resolution_note,
                    "refund_amount": str(d.refund_amount) if d.refund_amount is not None else None,
                    "created_at": d.created_at.isoformat() if d.created_at else None,
                })
        except Exception:
            pass

        # ── Sérialisation des commandes (avec sous-commandes, produits, preuves)
        orders_data = []
        payments_flat = []
        for o in orders:
            # Preuves du paiement
            proofs_data = []
            try:
                proofs = list(o.payment.proofs.all())
            except Exception:
                proofs = []
            for p in proofs:
                proofs_data.append({
                    "id": p.id,
                    "status": p.status,
                    "status_display": p.get_status_display(),
                    "rejection_reason": p.rejection_reason or "",
                    "note": p.note or "",
                    "uploaded_at": p.uploaded_at.isoformat() if p.uploaded_at else None,
                    "verified_at": p.verified_at.isoformat() if p.verified_at else None,
                    "verified_by_email": p.verified_by.email if p.verified_by_id else None,
                    "file_url": f"/payments/proofs/{p.id}/file/",
                })
                payments_flat.append({
                    "id": p.id,
                    "order_number": o.number,
                    "order_id": o.id,
                    "amount": str(o.payment.amount) if hasattr(o, "payment") else str(o.total),
                    "method": o.payment.get_method_display() if hasattr(o, "payment") else None,
                    "status": p.status,
                    "status_display": p.get_status_display(),
                    "rejection_reason": p.rejection_reason or "",
                    "uploaded_at": p.uploaded_at.isoformat() if p.uploaded_at else None,
                    "verified_at": p.verified_at.isoformat() if p.verified_at else None,
                    "verified_by_email": p.verified_by.email if p.verified_by_id else None,
                    "file_url": f"/payments/proofs/{p.id}/file/",
                })

            # Sous-commandes / boutiques
            suborders_data = []
            for sub in o.suborders.all():
                seller = sub.seller
                shop_name = seller.commercial_name if seller else "Maison Modest"
                try:
                    from apps.stores.models import SellerStore
                    st = SellerStore.objects.filter(seller=seller).first() if seller else None
                    if st:
                        shop_name = getattr(st, "name", None) or getattr(st, "shop_name", None) or shop_name
                except Exception:
                    pass

                items_data = []
                for it in sub.items.all():
                    img_url = None
                    try:
                        if it.product:
                            img = it.product.images.filter(is_main=True).first() or it.product.images.first()
                            if img and img.image:
                                img_url = request.build_absolute_uri(img.image.url)
                    except Exception:
                        pass
                    items_data.append({
                        "id": it.id,
                        "product_name": it.product_name,
                        "product_image": img_url,
                        "variant_label": it.variant_label or "",
                        "quantity": it.quantity,
                        "unit_price": str(it.unit_price),
                        "line_total": str(it.line_total),
                        "measurements_text": it.measurements_text or "",
                    })

                suborders_data.append({
                    "id": sub.id,
                    "number": sub.number,
                    "shop_name": shop_name,
                    "seller_name": seller.commercial_name if seller else "Plateforme",
                    "status": sub.status,
                    "status_display": sub.get_status_display(),
                    "subtotal": str(sub.subtotal),
                    "total": str(sub.total),
                    "items": items_data,
                })

            orders_data.append({
                "id": o.id,
                "number": o.number,
                "status": o.status,
                "status_display": o.get_status_display(),
                "total": str(o.total),
                "subtotal": str(o.subtotal),
                "created_at": o.created_at.isoformat() if o.created_at else None,
                "paid_at": o.paid_at.isoformat() if o.paid_at else None,
                "delivered_at": o.delivered_at.isoformat() if o.delivered_at else None,
                "archived_at": o.archived_at.isoformat() if o.archived_at else None,
                "store_names": list({s["shop_name"] for s in suborders_data}),
                "suborders": suborders_data,
                "proofs": proofs_data,
            })

        # ── Infos utilisateur
        address_snapshot = {}
        if all_orders.exists():
            first = all_orders.order_by("-created_at").first()
            address_snapshot = first.shipping_address_snapshot or {}

        return Response({
            "user": {
                "id": user.id,
                "email": user.email,
                "full_name": (
                    user.get_full_name().strip()
                    if hasattr(user, "get_full_name") and user.get_full_name().strip()
                    else address_snapshot.get("full_name") or user.email
                ),
                "phone": address_snapshot.get("phone") or getattr(user, "phone", "") or "",
                "date_joined": user.date_joined.isoformat() if hasattr(user, "date_joined") and user.date_joined else None,
                "is_active": getattr(user, "is_active", True),
            },
            "stats": {
                "total_orders": total_orders,
                "total_spent": str(total_spent),
                "delivered_count": delivered_count,
                "pending_payment_count": pending_payment_count,
                "archived_count": archived_count,
                "disputes_count": len(disputes_qs),
            },
            "orders": orders_data,
            "payments": payments_flat,
            "disputes": disputes_qs,
        })


class AdminClientsWithOrdersView(APIView):
    """GET /api/admin/orders/clients-with-orders/?search=...
    Uniquement les utilisateurs ayant au moins une commande.
    """
    permission_classes = [IsManager]

    def get(self, request):
        from decimal import Decimal
        from django.contrib.auth import get_user_model
        from django.db.models import Count, Sum, Max, Q

        User = get_user_model()
        qs = (
            User.objects
            .filter(orders__isnull=False)
            .annotate(
                orders_count=Count("orders", distinct=True),
                total_spent=Sum("orders__total"),
                last_order_at=Max("orders__created_at"),
            )
            .order_by("-last_order_at", "-id")
        )

        search = (request.query_params.get("search") or "").strip()
        if search:
            fields = {f.name for f in User._meta.get_fields()}
            q = Q(email__icontains=search)
            if "username" in fields:
                q |= Q(username__icontains=search)
            if "first_name" in fields:
                q |= Q(first_name__icontains=search)
            if "last_name" in fields:
                q |= Q(last_name__icontains=search)
            if "phone" in fields:
                q |= Q(phone__icontains=search)
            qs = qs.filter(q)

        results = []
        for u in qs[:300]:
            full = ""
            try:
                full = (u.get_full_name() or "").strip()
            except Exception:
                full = ""
            if not full:
                full = getattr(u, "username", "") or u.email
            results.append({
                "id": u.id,
                "email": u.email,
                "full_name": full,
                "phone": getattr(u, "phone", "") or "",
                "date_joined": u.date_joined.isoformat() if getattr(u, "date_joined", None) else None,
                "is_active": getattr(u, "is_active", True),
                "orders_count": u.orders_count,
                "total_spent": str(u.total_spent or Decimal("0.00")),
                "last_order_at": u.last_order_at.isoformat() if u.last_order_at else None,
            })
        return Response(results)
