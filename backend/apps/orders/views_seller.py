"""Endpoints vendeur pour le changement de statut des sous-commandes."""
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.sellers.permissions import IsVendeur
from .models import Order, SubOrder


ALLOWED_TRANSITIONS = {
    "en_attente": ["en_preparation", "annulee"],
    "en_preparation": ["expediee", "annulee"],
    "expediee": ["livree"],
}


class SellerSubOrderStatusView(APIView):
    """PATCH /api/seller/suborders/<id>/status/  body: {"status": "en_preparation"}"""
    permission_classes = [IsVendeur]

    def patch(self, request, pk):
        profile = request.user.seller_profile
        sub = get_object_or_404(SubOrder, pk=pk, seller=profile)

        new_status = (request.data.get("status") or "").strip()
        if not new_status:
            return Response(
                {"detail": "Le champ 'status' est obligatoire."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if new_status == sub.status:
            return Response(
                {"detail": "Le statut est deja defini a cette valeur."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        allowed = ALLOWED_TRANSITIONS.get(sub.status, [])
        if new_status not in allowed:
            return Response(
                {"detail": f"Transition non autorisee : '{sub.status}' -> '{new_status}'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        old_status = sub.status
        sub.status = new_status
        sub.save(update_fields=["status", "updated_at"])

        order = sub.order
        all_delivered = not order.suborders.exclude(status="livree").exists()
        if all_delivered and order.status != Order.Status.LIVREE:
            order.set_status(
                Order.Status.LIVREE,
                by_user=request.user,
                note="Toutes les sous-commandes sont livrees",
            )

        return Response({
            "detail": f"Statut mis a jour : {old_status} -> {new_status}.",
            "suborder_id": sub.id,
            "status": sub.status,
        })