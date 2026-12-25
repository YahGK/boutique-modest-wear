from collections import defaultdict
from datetime import datetime, time as dtime

from django.db.models import Q, Prefetch, Sum
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from apps.orders.models import Order
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.notifications.utils import notify
from .models import PaymentProof
from .serializers import PaymentMethodSerializer
from .serializers_admin import (
    AdminPaymentProofSerializer,
    AdminPaymentOrderSummarySerializer,
    AdminPaymentOrderDetailSerializer,
    _client_full_name,
)


def _parse_bound(value, end=False):
    if not value:
        return None
    try:
        if len(value) == 10:
            d = datetime.strptime(value, "%Y-%m-%d").date()
            t = dtime.max if end else dtime.min
            return datetime.combine(d, t, timezone.get_current_timezone())
        dt = parse_datetime(value)
        if dt is None:
            return None
        if timezone.is_naive(dt):
            dt = timezone.make_aware(dt, timezone.get_current_timezone())
        return dt
    except Exception:
        return None


class AdminPaymentProofListView(APIView):
    """GET /api/admin/payments/proofs/ — liste + filtres + pagination optionnelle."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = PaymentProof.objects.select_related(
            "payment__order", "payment__order__user", "verified_by"
        ).prefetch_related("payment__order__suborders__seller").order_by("-uploaded_at", "-id")

        # Exclure les preuves archivees par defaut
        if request.query_params.get("include_archived") not in ("1", "true", "True"):
            qs = qs.filter(archived_at__isnull=True)

        status_param = request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)

        search = (request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(payment__order__number__icontains=search)
                | Q(payment__order__user__email__icontains=search)
                | Q(payment__order__shipping_address_snapshot__full_name__icontains=search)
            )

        order_q = (request.query_params.get("order") or request.query_params.get("order_number") or "").strip()
        if order_q:
            qs = qs.filter(payment__order__number__icontains=order_q)

        user_q = (request.query_params.get("user") or request.query_params.get("client") or "").strip()
        if user_q:
            qs = qs.filter(
                Q(payment__order__user__email__icontains=user_q)
                | Q(payment__order__shipping_address_snapshot__full_name__icontains=user_q)
            )

        method = request.query_params.get("method")
        if method:
            qs = qs.filter(payment__method=method)

        date_field = request.query_params.get("date_field", "uploaded_at")
        if date_field not in ("uploaded_at", "verified_at"):
            date_field = "uploaded_at"
        d_from = _parse_bound(request.query_params.get("date_from"), end=False)
        d_to = _parse_bound(request.query_params.get("date_to"), end=True)
        if d_from:
            qs = qs.filter(**{f"{date_field}__gte": d_from})
        if d_to:
            qs = qs.filter(**{f"{date_field}__lte": d_to})

        amount_min = request.query_params.get("amount_min")
        if amount_min:
            qs = qs.filter(payment__amount__gte=amount_min)
        amount_max = request.query_params.get("amount_max")
        if amount_max:
            qs = qs.filter(payment__amount__lte=amount_max)

        paginated = request.query_params.get("paginated") in ("1", "true", "True")
        if paginated:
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
                "results": AdminPaymentProofSerializer(slice_qs, many=True).data,
            })

        return Response(AdminPaymentProofSerializer(qs[:500], many=True).data)


class AdminPaymentProofPendingCountView(APIView):
    """GET /api/admin/payments/proofs/pending-count/ — compteur pour badge menu."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = PaymentProof.objects.filter(archived_at__isnull=True)
        by_status = {
            "en_attente": qs.filter(status=PaymentProof.Status.EN_ATTENTE).count(),
            "accepte": qs.filter(status=PaymentProof.Status.ACCEPTE).count(),
            "refuse": qs.filter(status=PaymentProof.Status.REFUSE).count(),
        }
        return Response({
            "count": by_status["en_attente"],
            "pending": by_status["en_attente"],
            "by_status": by_status,
            "total": sum(by_status.values()),
        })


class AdminPaymentProofAcceptView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk):
        proof = get_object_or_404(PaymentProof.objects.select_related("payment__order__user"), pk=pk)
        if proof.status != PaymentProof.Status.EN_ATTENTE:
            return Response(
                {"detail": "Cette preuve a deja ete traitee."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .services import accept_payment_proof
        try:
            accept_payment_proof(proof, by_user=request.user)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        notify(
            proof.payment.order.user, kind="payment_accepted",
            title="Paiement accepte",
            message=(
                f"Votre paiement pour la commande {proof.payment.order.number} a ete "
                f"verifie avec succes. Votre commande va maintenant etre preparee."
            ),
            link=f"/account/orders/{proof.payment.order.number}",
        )
        return Response({"detail": "Preuve acceptee."})


class AdminPaymentProofRefuseView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk):
        proof = get_object_or_404(PaymentProof.objects.select_related("payment__order__user"), pk=pk)
        reason = (request.data.get("reason") or request.data.get("rejection_reason") or "").strip()
        if not reason:
            return Response(
                {"detail": "Le motif de refus est obligatoire."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .services import refuse_payment_proof
        try:
            proof, _ = refuse_payment_proof(proof, by_user=request.user, reason=reason)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        order = proof.payment.order
        notify(
            order.user, kind="payment_refused",
            title="Paiement refuse",
            message=(
                f"Votre preuve de paiement pour la commande {order.number} a ete refusee. "
                f"Motif : {reason}. Vous pouvez envoyer une nouvelle preuve."
            ),
            link=f"/compte/commandes/{order.number}",
        )

        return Response({
            "detail": "Preuve refusee. La commande repasse en attente de paiement.",
            "order_status": order.status,
        })


class AdminPaymentStatsView(APIView):
    """GET /api/admin/payments/stats/ ? 6 KPI globaux."""
    permission_classes = [IsManager]

    def get(self, request):
        from decimal import Decimal
        qs = PaymentProof.objects.filter(archived_at__isnull=True)
        archived_qs = PaymentProof.objects.filter(archived_at__isnull=False)
        archived_total = archived_qs.count()
        pending = qs.filter(status=PaymentProof.Status.EN_ATTENTE).count()
        accepted = qs.filter(status=PaymentProof.Status.ACCEPTE).count()
        refused = qs.filter(status=PaymentProof.Status.REFUSE).count()
        total = pending + accepted + refused

        amt_verified = (
            qs.filter(status=PaymentProof.Status.ACCEPTE)
              .aggregate(s=Sum("payment__amount"))["s"] or Decimal("0.00")
        )
        amt_pending = (
            qs.filter(status=PaymentProof.Status.EN_ATTENTE)
              .aggregate(s=Sum("payment__amount"))["s"] or Decimal("0.00")
        )
        amt_refused = (
            qs.filter(status=PaymentProof.Status.REFUSE)
              .aggregate(s=Sum("payment__amount"))["s"] or Decimal("0.00")
        )

        return Response({
            "total": total,
            "archived_total": archived_total,
            "pending": pending,
            "accepted": accepted,
            "refused": refused,
            "amount_verified": str(amt_verified.quantize(Decimal("0.01"))),
            "amount_pending": str(amt_pending.quantize(Decimal("0.01"))),
            "amount_refused": str(amt_refused.quantize(Decimal("0.01"))),
            "by_status": {"en_attente": pending, "accepte": accepted, "refuse": refused},
        })


class AdminPaymentClientsGroupedView(APIView):
    """
    GET /api/admin/payments/clients/
    Regroupe les commandes par client. Chaque carte client contient toutes ses
    commandes avec leurs preuves respectives.

    Params :
    - status: en_attente | accepte | refuse | all (default: all)
    - search: client name, email, phone, order number
    - date_from, date_to (YYYY-MM-DD) : filtre les commandes par date de creation
    - page, page_size (max 50)
    """
    permission_classes = [IsManager]

    def get(self, request):
        from decimal import Decimal
        status_filter = (request.query_params.get("status") or "all").strip()
        search = (request.query_params.get("search") or "").strip()
        date_from = _parse_bound(request.query_params.get("date_from"), end=False)
        date_to = _parse_bound(request.query_params.get("date_to"), end=True)

        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except ValueError:
            page = 1
        try:
            page_size = max(1, min(50, int(request.query_params.get("page_size", 10))))
        except ValueError:
            page_size = 10

        orders_qs = (
            Order.objects
            .select_related("user", "payment")
            .prefetch_related(
                "suborders__seller",
                Prefetch(
                    "payment__proofs",
                    queryset=PaymentProof.objects.order_by("-uploaded_at", "-id"),
                ),
            )
            .filter(payment__proofs__isnull=False)
            .distinct()
            .order_by("-created_at")
        )

        if date_from:
            orders_qs = orders_qs.filter(created_at__gte=date_from)
        if date_to:
            orders_qs = orders_qs.filter(created_at__lte=date_to)

        if search:
            orders_qs = orders_qs.filter(
                Q(number__icontains=search)
                | Q(user__email__icontains=search)
                | Q(shipping_address_snapshot__full_name__icontains=search)
                | Q(shipping_address_snapshot__phone__icontains=search)
            )

        orders = list(orders_qs)

        # Associer la derniere preuve (deja triee desc par Prefetch) a chaque commande
        latest_proof_by_order = {}
        for o in orders:
            try:
                ps = list(o.payment.proofs.all())
            except Exception:
                ps = []
            if ps:
                latest_proof_by_order[o.id] = ps[0]

        # Filtre de statut au niveau client : clients ayant au moins une
        # commande dont la derniere preuve a ce statut
        if status_filter and status_filter != "all":
            orders = [
                o for o in orders
                if latest_proof_by_order.get(o.id)
                and latest_proof_by_order[o.id].status == status_filter
            ]

        groups = defaultdict(list)
        for o in orders:
            groups[o.user_id].append(o)

        user_groups = list(groups.items())
        user_groups.sort(key=lambda g: max(o.created_at for o in g[1]), reverse=True)

        total_clients = len(user_groups)
        start = (page - 1) * page_size
        page_groups = user_groups[start:start + page_size]

        ctx = {"request": request}
        results = []
        for user_id, user_orders in page_groups:
            user_orders.sort(key=lambda o: o.created_at, reverse=True)
            user = user_orders[0].user
            addr = (user_orders[0].shipping_address_snapshot or {})
            client_name = _client_full_name(user, addr)
            phone = addr.get("phone") or getattr(user, "phone", "") or ""

            total_amount = sum((o.total or Decimal("0.00")) for o in user_orders)
            pending_n = sum(
                1 for o in user_orders
                if latest_proof_by_order.get(o.id)
                and latest_proof_by_order[o.id].status == PaymentProof.Status.EN_ATTENTE
            )
            accepted_n = sum(
                1 for o in user_orders
                if latest_proof_by_order.get(o.id)
                and latest_proof_by_order[o.id].status == PaymentProof.Status.ACCEPTE
            )
            refused_n = sum(
                1 for o in user_orders
                if latest_proof_by_order.get(o.id)
                and latest_proof_by_order[o.id].status == PaymentProof.Status.REFUSE
            )
            last_at = max(o.created_at for o in user_orders)

            orders_data = [
                AdminPaymentOrderSummarySerializer(o, context=ctx).data
                for o in user_orders
            ]

            results.append({
                "user_id": user_id,
                "client_name": client_name,
                "user_email": user.email,
                "phone": phone,
                "orders_count": len(user_orders),
                "total_amount": str(total_amount.quantize(Decimal("0.01"))),
                "pending_count": pending_n,
                "accepted_count": accepted_n,
                "refused_count": refused_n,
                "last_order_at": last_at.isoformat() if last_at else None,
                "orders": orders_data,
            })

        return Response({
            "count": total_clients,
            "page": page,
            "page_size": page_size,
            "results": results,
        })


class AdminPaymentOrderDetailView(APIView):
    """GET /api/admin/payments/orders/<int:pk>/ ? detail complet."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        order = get_object_or_404(
            Order.objects
            .select_related("user", "payment")
            .prefetch_related(
                "suborders__seller",
                "suborders__items__product__images",
                "suborders__items__product__categories",
                "suborders__items__product__variants",
                "suborders__items__variant__size",
                "suborders__items__variant__color",
                Prefetch(
                    "payment__proofs",
                    queryset=PaymentProof.objects.order_by("-uploaded_at", "-id"),
                ),
            ),
            pk=pk,
        )
        return Response(AdminPaymentOrderDetailSerializer(order, context={"request": request}).data)


# ???????????????????????????????????????????????????????????????????????
#  P1 ? CRUD admin des methodes de paiement
# ???????????????????????????????????????????????????????????????????????

class AdminPaymentMethodListCreateView(APIView):
    """GET / POST /api/admin/payments/payment-methods/."""
    permission_classes = [IsManager]

    def get(self, request):
        from .models import PaymentMethod
        qs = PaymentMethod.objects.all().order_by("display_order", "name")
        return Response(
            PaymentMethodSerializer(qs, many=True, context={"request": request}).data
        )

    def post(self, request):
        from .models import PaymentMethod
        ser = PaymentMethodSerializer(data=request.data, context={"request": request})
        ser.is_valid(raise_exception=True)
        pm = ser.save()
        return Response(
            PaymentMethodSerializer(pm, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class AdminPaymentMethodDetailView(APIView):
    """GET / PATCH / DELETE /api/admin/payments/payment-methods/<id>/."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        from .models import PaymentMethod
        pm = get_object_or_404(PaymentMethod, pk=pk)
        return Response(PaymentMethodSerializer(pm, context={"request": request}).data)

    def patch(self, request, pk):
        from .models import PaymentMethod
        pm = get_object_or_404(PaymentMethod, pk=pk)
        ser = PaymentMethodSerializer(
            pm, data=request.data, partial=True, context={"request": request}
        )
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(PaymentMethodSerializer(pm, context={"request": request}).data)

    def delete(self, request, pk):
        from .models import PaymentMethod
        pm = get_object_or_404(PaymentMethod, pk=pk)
        # Archive si utilisee dans des paiements, sinon supprime
        if pm.payments.exists():
            pm.is_active = False
            pm.save(update_fields=["is_active"])
            return Response({
                "detail": "Methode archivee (utilisee dans des paiements existants).",
                "archived": True,
            })
        pm.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ═══════════════════════════════════════════════════════════════════════
#  Archivage paiements (independant de l'archivage commandes)
# ═══════════════════════════════════════════════════════════════════════

class AdminPaymentProofArchivesView(APIView):
    """GET /api/admin/payments/proofs/archives/ — preuves archivees."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = (
            PaymentProof.objects
            .filter(archived_at__isnull=False)
            .select_related("payment__order", "payment__order__user", "verified_by")
            .order_by("-archived_at")
        )

        status_param = request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)

        search = (request.query_params.get("search") or "").strip()
        if search:
            from django.db.models import Q
            qs = qs.filter(
                Q(payment__order__number__icontains=search)
                | Q(payment__order__user__email__icontains=search)
                | Q(payment__order__shipping_address_snapshot__full_name__icontains=search)
            )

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
            "results": AdminPaymentProofSerializer(slice_qs, many=True).data,
        })


class AdminPaymentProofArchiveView(APIView):
    """POST /api/admin/payments/proofs/<id>/archive/ — archiver une preuve."""
    permission_classes = [IsManager]

    def post(self, request, pk):
        proof = get_object_or_404(PaymentProof, pk=pk)
        if proof.archived_at:
            return Response(
                {"detail": "Cette preuve est deja archivee."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        proof.try_archive()
        return Response({
            "detail": "Paiement archive.",
            "archived_at": proof.archived_at.isoformat() if proof.archived_at else None,
            "archive_expires_at": proof.archive_expires_at.isoformat() if proof.archive_expires_at else None,
        })


class AdminPaymentProofBulkArchiveView(APIView):
    """POST /api/admin/payments/proofs/bulk-archive/ — body {"ids": [1,2,3]}."""
    permission_classes = [IsManager]

    def post(self, request):
        ids = (request.data or {}).get("ids", [])
        if not isinstance(ids, list) or not ids:
            return Response(
                {"detail": "Aucun ID fourni."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            ids_int = [int(x) for x in ids]
        except (TypeError, ValueError):
            return Response(
                {"detail": "IDs invalides."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        qs = PaymentProof.objects.filter(pk__in=ids_int, archived_at__isnull=True)
        archived = 0
        for proof in qs:
            if proof.try_archive():
                archived += 1

        return Response({
            "detail": f"{archived} paiement(s) archive(s).",
            "archived": archived,
            "requested": len(ids_int),
        })


class AdminPaymentProofRestoreView(APIView):
    """POST /api/admin/payments/proofs/<id>/restore/ — restaurer une preuve."""
    permission_classes = [IsManager]

    def post(self, request, pk):
        proof = get_object_or_404(PaymentProof, pk=pk)
        if not proof.archived_at:
            return Response(
                {"detail": "Cette preuve n'est pas archivee."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        proof.restore_from_archive()
        return Response({"detail": "Paiement restaure dans la liste active."})
