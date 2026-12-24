from datetime import datetime, time as dtime

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.notifications.utils import notify
from .models import PaymentProof
from .serializers_admin import AdminPaymentProofSerializer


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
        qs = PaymentProof.objects.all()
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
            message=f"Votre paiement pour la commande {proof.payment.order.number} a ete accepte.",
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
            refuse_payment_proof(proof, by_user=request.user, reason=reason)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        notify(
            proof.payment.order.user, kind="payment_refused",
            title="Paiement refuse",
            message=f"Votre preuve de paiement a ete refusee : {reason}",
            link=f"/account/orders/{proof.payment.order.number}",
        )
        return Response({"detail": "Preuve refusee."})
