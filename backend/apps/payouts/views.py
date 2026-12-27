from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.notifications.utils import notify
from .models import SellerLedgerEntry, SellerBalance, SellerPayout
from .services import (
    get_or_create_balance, create_payout_request,
    mark_payout_paid, reject_payout,
)
from .serializers import (
    SellerLedgerEntrySerializer, SellerBalanceSerializer,
    SellerPayoutSerializer, SellerPayoutCreateSerializer,
    SellerPayoutPaySerializer, SellerPayoutRejectSerializer,
)


# ============ CÔTÉ VENDEUR ============

class MyBalanceView(APIView):
    """GET /api/seller/balance/ — solde du vendeur connecté."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not hasattr(request.user, "seller_profile"):
            return Response({"detail": "Vous n'êtes pas vendeur."},
                            status=status.HTTP_403_FORBIDDEN)
        balance = get_or_create_balance(request.user.seller_profile)
        return Response(SellerBalanceSerializer(balance).data)


class MyLedgerView(APIView):
    """GET /api/seller/ledger/ — historique financier du vendeur."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not hasattr(request.user, "seller_profile"):
            return Response({"detail": "Vous n'êtes pas vendeur."},
                            status=status.HTTP_403_FORBIDDEN)
        qs = SellerLedgerEntry.objects.filter(
            seller=request.user.seller_profile
        ).select_related("related_order", "related_suborder", "related_payout")
        return Response(SellerLedgerEntrySerializer(qs, many=True).data)


class MyPayoutsView(APIView):
    """GET /api/seller/payouts/ — liste des demandes de versement. POST — créer une."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not hasattr(request.user, "seller_profile"):
            return Response({"detail": "Vous n'êtes pas vendeur."},
                            status=status.HTTP_403_FORBIDDEN)
        qs = SellerPayout.objects.filter(
            seller=request.user.seller_profile
        ).order_by("-requested_at")
        return Response(SellerPayoutSerializer(qs, many=True).data)

    def post(self, request):
        if not hasattr(request.user, "seller_profile"):
            return Response({"detail": "Vous n'êtes pas vendeur."},
                            status=status.HTTP_403_FORBIDDEN)
        serializer = SellerPayoutCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            payout = create_payout_request(
                request.user.seller_profile,
                serializer.validated_data["amount"],
                note=serializer.validated_data.get("note", ""),
            )
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(SellerPayoutSerializer(payout).data, status=status.HTTP_201_CREATED)


# ============ CÔTÉ ADMIN ============

class AdminPayoutListView(APIView):
    """GET /api/admin/payouts/ — liste tous les payouts."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = SellerPayout.objects.all().select_related("seller").order_by("-requested_at")
        st = request.query_params.get("status")
        if st:
            qs = qs.filter(status=st)
        return Response(SellerPayoutSerializer(qs, many=True).data)


class AdminPayoutPayView(APIView):
    """POST /api/admin/payouts/<id>/pay/  body: {"reference": "...", "note": "..."}"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        try:
            payout = SellerPayout.objects.select_related("seller").get(pk=pk)
        except SellerPayout.DoesNotExist:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        serializer = SellerPayoutPaySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            mark_payout_paid(
                payout, by_user=request.user,
                reference=serializer.validated_data.get("reference", ""),
                note=serializer.validated_data.get("note", ""),
            )
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        # Notif vendeur
        if payout.seller.user_id:
            notify(
                payout.seller.user, kind="payment",
                title=f"Versement effectué : {payout.amount}€",
                message=f"Référence : {serializer.validated_data.get('reference', 'N/A')}",
                link="/seller/payouts",
            )
        return Response({"detail": "Versement effectué."})


class AdminPayoutRejectView(APIView):
    """POST /api/admin/payouts/<id>/reject/  body: {"reason": "..."}"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        try:
            payout = SellerPayout.objects.select_related("seller").get(pk=pk)
        except SellerPayout.DoesNotExist:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        serializer = SellerPayoutRejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            reject_payout(payout, by_user=request.user,
                          reason=serializer.validated_data["reason"])
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        if payout.seller.user_id:
            notify(
                payout.seller.user, kind="payment",
                title="Demande de versement refusée",
                message=f"Motif : {serializer.validated_data['reason']}",
                link="/seller/payouts",
            )
        return Response({"detail": "Versement refusé."})
