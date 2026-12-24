import mimetypes
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.utils import notify
from apps.orders.models import Order
from .models import Payment, PaymentProof
from .serializers import (
    PaymentProofSerializer, PaymentProofUploadSerializer, PaymentMethodSerializer,
)


class PaymentProofUploadView(APIView):
    """
    POST /api/payments/orders/<order_number>/proofs/   (multipart/form-data)
    - Le user doit ?tre le propri?taire de la commande
    - Passe la commande au statut 'preuve_envoyee'
    - Notifie les admins (in-app)
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, order_number):
        order = get_object_or_404(Order, number=order_number, user=request.user)
        try:
            payment = order.payment
        except Payment.DoesNotExist:
            return Response({"detail": "Paiement introuvable pour cette commande."},
                            status=status.HTTP_400_BAD_REQUEST)

        # Garde-fous : pas d'upload sur commande annulee/remboursee, ni sur paiement deja accepte
        if order.status in (Order.Status.ANNULEE, Order.Status.REMBOURSEE):
            return Response(
                {"detail": "Cette commande est annulee ou remboursee. Impossible d'envoyer une preuve."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if payment.proofs.filter(status=PaymentProof.Status.ACCEPTE).exists():
            return Response(
                {"detail": "Le paiement de cette commande est deja accepte."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = PaymentProofUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        proof = PaymentProof.objects.create(
            payment=payment,
            file=serializer.validated_data["file"],
            note=serializer.validated_data.get("note", ""),
        )

        # Met ? jour le statut de la commande
        if order.status in (Order.Status.EN_ATTENTE_PAIEMENT, Order.Status.PREUVE_ENVOYEE):
            order.set_status(Order.Status.PREUVE_ENVOYEE, by_user=request.user,
                             note="Preuve de paiement d?pos?e")

        # Notifie les admins
        from django.contrib.auth import get_user_model
        User = get_user_model()
        for admin in User.objects.filter(role=User.Role.ADMIN, is_active=True):
            notify(
                admin, kind="payment",
                title=f"Nouvelle preuve ? v?rifier : {order.number}",
                message=f"Preuve #{proof.pk} d?pos?e par {request.user.email}.",
                link=f"/admin/orders/{order.pk}",
            )

        return Response(
            PaymentProofSerializer(proof, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class PaymentProofFileView(APIView):
    """
    GET /api/payments/proofs/<id>/file/
    ?? R?GLE CRITIQUE n?1 : un client ne doit JAMAIS voir la preuve d'un autre client.
    - Owner (order.user) ? OK
    - Admin / Manager ? OK
    - Sinon ? 404 (ne pas r?v?ler l'existence)
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            proof = PaymentProof.objects.select_related(
                "payment__order__user"
            ).get(pk=pk)
        except PaymentProof.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_owner = proof.payment.order.user_id == user.id
        is_admin_or_manager = user.is_authenticated and (user.is_admin or user.is_manager)
        if not (is_owner or is_admin_or_manager):
            return Response(status=status.HTTP_404_NOT_FOUND)

        try:
            f = proof.file.open("rb")
        except FileNotFoundError:
            return Response({"detail": "Fichier introuvable sur le disque."},
                            status=status.HTTP_404_NOT_FOUND)

        content_type, _ = mimetypes.guess_type(proof.file.name)
        return FileResponse(f, content_type=content_type or "application/octet-stream")


class PaymentProofListView(APIView):
    """GET /api/payments/proofs/ ? toutes les preuves de l'utilisateur connect?."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = PaymentProof.objects.filter(
            payment__order__user=request.user
        ).select_related("payment__order").order_by("-uploaded_at")
        return Response(
            PaymentProofSerializer(qs, many=True, context={"request": request}).data
        )


class PaymentMethodPublicListView(APIView):
    """GET /api/payments/payment-methods/ ? methodes actives pour le client."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from .models import PaymentMethod
        qs = PaymentMethod.objects.filter(is_active=True).order_by("display_order", "name")
        return Response(
            PaymentMethodSerializer(qs, many=True, context={"request": request}).data
        )
