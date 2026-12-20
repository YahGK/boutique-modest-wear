from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.orders.models import Order
from apps.sellers.models import SellerProfile
from .models import Invoice
from .serializers import InvoiceSerializer
from .services import (
    generate_invoice_for_order,
    generate_invoice_for_suborder,
)


def _user_can_access_invoice(user, invoice):
    """Autorise : owner client, vendeur du suborder, admin/manager."""
    if user.role in ("admin", "manager"):
        return True
    if invoice.order.user_id == user.id:
        return True
    if invoice.seller and invoice.seller.user_id == user.id:
        return True
    return False


# -------------------------------------------------------- CLIENT

class ClientOrderInvoicesView(APIView):
    """
    GET /api/orders/<number>/invoices/
    Liste les factures d'une commande. Genere la facture globale + les factures
    de suborders si elles n'existent pas encore.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, number):
        order = get_object_or_404(Order, number=number, user=request.user)

        # Auto-generation (idempotent)
        generate_invoice_for_order(order)
        for sub in order.suborders.filter(seller__isnull=False):
            generate_invoice_for_suborder(sub)

        qs = Invoice.objects.filter(order=order).select_related(
            "suborder", "seller",
        ).order_by("kind", "-created_at")
        ctx = {"request": request}
        return Response(InvoiceSerializer(qs, many=True, context=ctx).data)


class InvoiceDownloadView(APIView):
    """GET /api/invoices/<id>/download/ — telecharge le PDF (protege)."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        inv = get_object_or_404(Invoice, pk=pk)
        if not _user_can_access_invoice(request.user, inv):
            raise Http404("Facture introuvable.")
        if not inv.pdf_file:
            return Response({"detail": "PDF non genere."}, status=404)
        try:
            return FileResponse(
                inv.pdf_file.open("rb"),
                as_attachment=True,
                filename=f"{inv.number}.pdf",
                content_type="application/pdf",
            )
        except FileNotFoundError:
            raise Http404("Fichier PDF introuvable sur le serveur.")


# -------------------------------------------------------- SELLER

class SellerInvoicesView(APIView):
    """GET /api/seller/invoices/ — liste des factures de sous-commandes du vendeur."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sp = SellerProfile.objects.filter(user=request.user).first()
        if not sp:
            return Response({"detail": "Profil vendeur introuvable."}, status=403)
        qs = Invoice.objects.filter(
            kind=Invoice.Kind.SUBORDER, seller=sp,
        ).select_related("order", "suborder").order_by("-created_at")
        ctx = {"request": request}
        return Response(InvoiceSerializer(qs, many=True, context=ctx).data)


# -------------------------------------------------------- ADMIN

class AdminInvoiceListView(APIView):
    """GET /api/admin/invoices/ (filtres: kind, seller, order)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = Invoice.objects.select_related(
            "order", "suborder", "seller",
        ).order_by("-created_at")

        for f in ("kind",):
            v = request.query_params.get(f)
            if v:
                qs = qs.filter(**{f: v})
        if request.query_params.get("seller"):
            qs = qs.filter(seller_id=request.query_params["seller"])
        if request.query_params.get("order"):
            qs = qs.filter(order__number=request.query_params["order"])

        ctx = {"request": request}
        return Response(InvoiceSerializer(qs, many=True, context=ctx).data)