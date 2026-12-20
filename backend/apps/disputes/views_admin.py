from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.notifications.utils import notify
from .models import Dispute, DisputeMessage, ReturnRequest
from .serializers import (
    DisputeSerializer,
    DisputeAdminUpdateSerializer,
    DisputeMessageSerializer,
    DisputeMessageCreateSerializer,
    ReturnRequestSerializer,
)
from .services import process_refund


class AdminDisputeListView(APIView):
    """GET /api/admin/disputes/ (filtres: status, type, order, user)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = Dispute.objects.select_related(
            "user", "order", "suborder", "order_item"
        ).prefetch_related("messages")

        for f in ("status", "type"):
            v = request.query_params.get(f)
            if v:
                qs = qs.filter(**{f: v})

        if request.query_params.get("order"):
            qs = qs.filter(order__number=request.query_params["order"])
        if request.query_params.get("user"):
            qs = qs.filter(user__email__icontains=request.query_params["user"])

        return Response(DisputeSerializer(qs.order_by("-created_at"), many=True).data)


class AdminDisputeDetailView(APIView):
    """GET /api/admin/disputes/<id>/ + PATCH (changer statut / resolution)."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        d = get_object_or_404(
            Dispute.objects.select_related("user", "order", "suborder", "order_item").prefetch_related("messages"),
            pk=pk,
        )
        return Response(DisputeSerializer(d).data)

    def patch(self, request, pk):
        d = get_object_or_404(Dispute, pk=pk)
        ser = DisputeAdminUpdateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data

        if "status" in data:
            d.status = data["status"]
        if "resolution" in data:
            d.resolution = data["resolution"]
        if "resolution_note" in data:
            d.resolution_note = data["resolution_note"]
        d.save(update_fields=["status", "resolution", "resolution_note", "updated_at"])

        notify(
            d.user, kind="dispute_update",
            title=f"Litige mis a jour : {d.get_status_display()}",
            message=f"Litige #{d.pk} — {d.subject} : {d.get_status_display()}",
            link=f"/compte/litiges/{d.pk}",
        )
        return Response(DisputeSerializer(d).data)


class AdminDisputeAddMessageView(APIView):
    """POST /api/admin/disputes/<id>/messages/ — repondre (admin)."""
    permission_classes = [IsManager]

    def post(self, request, pk):
        d = get_object_or_404(Dispute, pk=pk)
        ser = DisputeMessageCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        msg = DisputeMessage.objects.create(
            dispute=d,
            sender=request.user,
            message=ser.validated_data["message"],
            attachment=ser.validated_data.get("attachment"),
            is_admin=True,
        )
        notify(
            d.user, kind="dispute_message",
            title="Nouveau message sur votre litige",
            message=f"Litige #{d.pk} — {d.subject}",
            link=f"/compte/litiges/{d.pk}",
        )
        return Response(DisputeMessageSerializer(msg).data, status=status.HTTP_201_CREATED)


class AdminDisputeResolveView(APIView):
    """
    POST /api/admin/disputes/<id>/resolve/
    body: {"resolution": "...", "note": "...", "refund_amount": "10.00"}
    Marque le litige comme resolu ET traite le remboursement (ledger + balance).
    """
    permission_classes = [IsManager]

    def post(self, request, pk):
        d = get_object_or_404(Dispute, pk=pk)
        resolution = request.data.get("resolution", "")
        note = request.data.get("note", "")
        refund_amount = request.data.get("refund_amount")

        if not resolution:
            return Response(
                {"detail": "Le champ 'resolution' est obligatoire."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            amt = float(refund_amount) if refund_amount not in (None, "") else None
        except (TypeError, ValueError):
            return Response(
                {"detail": "Montant de remboursement invalide."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        d.mark_resolved(
            resolution=resolution, note=note, refund_amount=amt, by_user=request.user,
        )

        # ✅ Etape 8C : traiter le remboursement (ledger + balance)
        entries = []
        if resolution in (
            Dispute.Resolution.REMBOURSEMENT_TOTAL,
            Dispute.Resolution.REMBOURSEMENT_PARTIEL,
        ):
            entries = process_refund(d, by_user=request.user)

        notify(
            d.user, kind="dispute_resolved",
            title="Litige resolu",
            message=f"Litige #{d.pk} — {d.subject} : {d.get_resolution_display()}",
            link=f"/compte/litiges/{d.pk}",
        )
        return Response({
            "dispute": DisputeSerializer(d).data,
            "refund_entries": [
                {"id": e.id, "seller": e.seller_id, "amount": str(e.amount)}
                for e in entries
            ],
        })


class AdminReturnRequestListView(APIView):
    """GET /api/admin/returns/ (liste + filtres)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = ReturnRequest.objects.select_related("user", "order_item").order_by("-created_at")
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        return Response(ReturnRequestSerializer(qs, many=True).data)


class AdminReturnRequestUpdateView(APIView):
    """PATCH /api/admin/returns/<id>/ — changer le statut."""
    permission_classes = [IsManager]

    def patch(self, request, pk):
        rr = get_object_or_404(ReturnRequest, pk=pk)
        new_status = request.data.get("status")
        if new_status not in dict(ReturnRequest.Status.choices):
            return Response({"detail": "Statut invalide."}, status=status.HTTP_400_BAD_REQUEST)
        rr.status = new_status
        rr.save(update_fields=["status", "updated_at"])
        return Response(ReturnRequestSerializer(rr).data)