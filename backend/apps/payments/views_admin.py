from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.notifications.utils import notify
from .models import PaymentProof
from .serializers_admin import AdminPaymentProofSerializer


class AdminPaymentProofListView(APIView):
    """GET /api/admin/payments/proofs/ — liste + filtres."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = PaymentProof.objects.select_related(
            "payment__order", "payment__order__user", "verified_by"
        ).order_by("-id")

        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        if request.query_params.get("order"):
            qs = qs.filter(payment__order__number=request.query_params["order"])
        if request.query_params.get("user"):
            qs = qs.filter(payment__order__user__email__icontains=request.query_params["user"])
        if request.query_params.get("date_from"):
            qs = qs.filter(verified_at__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(verified_at__lte=request.query_params["date_to"])

        return Response(AdminPaymentProofSerializer(qs[:500], many=True).data)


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
        reason = request.data.get("reason", "").strip()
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