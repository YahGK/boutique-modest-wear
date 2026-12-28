"""Endpoints vendeur pour la gestion des methodes de paiement + preuves."""
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import SubOrder
from apps.sellers.permissions import IsVendeur
from .models import Payment, PaymentMethod, PaymentProof
from .serializers import PaymentMethodSerializer
from .services import accept_payment_proof, refuse_payment_proof


def _seller_profile(request):
    return request.user.seller_profile


def _seller_store(request):
    """Retourne la SellerStore du vendeur connecte (cree si absente)."""
    profile = request.user.seller_profile
    from apps.stores.models import SellerStore
    store, _ = SellerStore.objects.get_or_create(
        seller=profile,
        defaults={
            "name": getattr(profile, "commercial_name", "Ma boutique") or "Ma boutique",
            "slug": (getattr(profile, "commercial_name", "ma-boutique") or "ma-boutique").lower().replace(" ", "-")[:80],
        },
    )
    return store


class SellerPaymentMethodListCreateView(APIView):
    """GET/POST /api/seller/payments/methods/"""
    permission_classes = [IsVendeur]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        store = _seller_store(request)
        qs = PaymentMethod.objects.filter(store=store).order_by("display_order", "name")
        return Response(PaymentMethodSerializer(qs, many=True, context={"request": request}).data)

    def post(self, request):
        store = _seller_store(request)
        serializer = PaymentMethodSerializer(
            data=request.data,
            context={"request": request, "store": store},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class SellerPaymentMethodDetailView(APIView):
    """GET/PATCH/DELETE /api/seller/payments/methods/<id>/"""
    permission_classes = [IsVendeur]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def _get(self, request, pk):
        store = _seller_store(request)
        return get_object_or_404(PaymentMethod, pk=pk, store=store)

    def get(self, request, pk):
        pm = self._get(request, pk)
        return Response(PaymentMethodSerializer(pm, context={"request": request}).data)

    def patch(self, request, pk):
        pm = self._get(request, pk)
        serializer = PaymentMethodSerializer(
            pm, data=request.data, partial=True,
            context={"request": request, "store": pm.store},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        pm = self._get(request, pk)
        if Payment.objects.filter(payment_method=pm).exists():
            pm.is_active = False
            pm.save(update_fields=["is_active"])
            return Response(
                {"detail": "Methode archivee (utilisee dans des paiements)."},
                status=status.HTTP_200_OK,
            )
        pm.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SellerPaymentMethodToggleView(APIView):
    """POST /api/seller/payments/methods/<id>/toggle/"""
    permission_classes = [IsVendeur]

    def post(self, request, pk):
        store = _seller_store(request)
        pm = get_object_or_404(PaymentMethod, pk=pk, store=store)
        pm.is_active = not pm.is_active
        pm.save(update_fields=["is_active"])
        return Response(PaymentMethodSerializer(pm, context={"request": request}).data)


# ============================================================ PREUVES

class SellerPaymentProofListView(APIView):
    """GET /api/seller/payments/proofs/ — preuves des commandes du vendeur."""
    permission_classes = [IsVendeur]

    def get(self, request):
        profile = _seller_profile(request)
        order_ids = (
            SubOrder.objects.filter(seller=profile)
            .values_list("order_id", flat=True).distinct()
        )
        qs = (
            PaymentProof.objects
            .filter(payment__order_id__in=order_ids, archived_at__isnull=True)
            .select_related("payment__order__user", "verified_by")
            .order_by("-uploaded_at", "-id")
        )
        status_param = request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)

        results = []
        for proof in qs[:200]:
            order = proof.payment.order
            results.append({
                "id": proof.id,
                "payment_id": proof.payment_id,
                "order_id": order.id,
                "order_number": order.number,
                "order_status": order.status,
                "order_total": str(order.total),
                "customer_email": order.user.email if order.user_id else None,
                "amount": str(proof.payment.amount),
                "method": proof.payment.method,
                "method_name": proof.payment.payment_method_name_snapshot or proof.payment.get_method_display(),
                "file_url": f"/api/payments/proofs/{proof.pk}/file/",
                "note": proof.note,
                "status": proof.status,
                "status_display": proof.get_status_display(),
                "rejection_reason": proof.rejection_reason,
                "uploaded_at": proof.uploaded_at.isoformat() if proof.uploaded_at else None,
                "verified_at": proof.verified_at.isoformat() if proof.verified_at else None,
                "verified_by_email": proof.verified_by.email if proof.verified_by_id else None,
            })
        return Response(results)


class SellerPaymentProofPendingCountView(APIView):
    """GET /api/seller/payments/proofs/pending-count/"""
    permission_classes = [IsVendeur]

    def get(self, request):
        profile = _seller_profile(request)
        order_ids = (
            SubOrder.objects.filter(seller=profile)
            .values_list("order_id", flat=True).distinct()
        )
        qs = PaymentProof.objects.filter(
            payment__order_id__in=order_ids, archived_at__isnull=True,
        )
        return Response({
            "pending": qs.filter(status=PaymentProof.Status.EN_ATTENTE).count(),
            "accepted": qs.filter(status=PaymentProof.Status.ACCEPTE).count(),
            "refused": qs.filter(status=PaymentProof.Status.REFUSE).count(),
        })


class SellerPaymentProofAcceptView(APIView):
    """POST /api/seller/payments/proofs/<id>/accept/"""
    permission_classes = [IsVendeur]

    def post(self, request, pk):
        profile = _seller_profile(request)
        proof = get_object_or_404(
            PaymentProof.objects.select_related("payment__order"), pk=pk,
        )
        if not SubOrder.objects.filter(seller=profile, order=proof.payment.order).exists():
            return Response(
                {"detail": "Vous n'etes pas concerne par cette commande."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if proof.status != PaymentProof.Status.EN_ATTENTE:
            return Response(
                {"detail": "Cette preuve a deja ete traitee."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            accept_payment_proof(proof, by_user=request.user, note="Paiement verifie par le vendeur")
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({
            "detail": "Paiement accepte.",
            "proof_id": proof.id,
            "order_status": proof.payment.order.status,
        })


class SellerPaymentProofRefuseView(APIView):
    """POST /api/seller/payments/proofs/<id>/refuse/  body: {"reason": "..."}"""
    permission_classes = [IsVendeur]

    def post(self, request, pk):
        profile = _seller_profile(request)
        proof = get_object_or_404(
            PaymentProof.objects.select_related("payment__order"), pk=pk,
        )
        if not SubOrder.objects.filter(seller=profile, order=proof.payment.order).exists():
            return Response(
                {"detail": "Vous n'etes pas concerne par cette commande."},
                status=status.HTTP_403_FORBIDDEN,
            )
        reason = (request.data.get("reason") or request.data.get("rejection_reason") or "").strip()
        if not reason:
            return Response(
                {"detail": "Un motif de refus est obligatoire."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            refuse_payment_proof(proof, by_user=request.user, reason=reason)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({
            "detail": "Paiement refuse.",
            "proof_id": proof.id,
            "order_status": proof.payment.order.status,
        })