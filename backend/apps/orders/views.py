from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Order
from .serializers import OrderSerializer, CheckoutSerializer
from .services import create_order_from_cart, CheckoutError


class OrderListCreateView(APIView):
    """
    GET  /api/orders/         ? liste des commandes du client
    POST /api/orders/         ? checkout : cr?e la commande depuis le panier
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Order.objects.filter(user=request.user).prefetch_related(
            "items__product__images", "items__variant", "status_history"
        ).order_by("-created_at")
        return Response(OrderSerializer(qs, many=True, context={"request": request}).data)

    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            order = create_order_from_cart(user=request.user, validated_data=serializer.validated_data)
        except CheckoutError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(OrderSerializer(order, context={"request": request}).data, status=status.HTTP_201_CREATED)


class OrderDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, number):
        order = Order.objects.filter(number=number, user=request.user).prefetch_related("items__product__images", "items__variant").first()
        if not order:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        return Response(OrderSerializer(order, context={"request": request}).data)


from django.http import FileResponse
from .invoice import generate_invoice_pdf


class OrderInvoiceView(APIView):
    """GET /api/orders/<number>/invoice/ ? facture PDF (client ou admin)."""
    permission_classes = [IsAuthenticated]

    def get(self, request, number):
        order = Order.objects.filter(number=number).first()
        if not order:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        # Un client ne voit que sa facture ; un admin/manager voit tout
        is_owner = order.user_id == request.user.id
        is_admin_or_manager = request.user.is_admin or request.user.is_manager
        if not (is_owner or is_admin_or_manager):
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        buf = generate_invoice_pdf(order)
        return FileResponse(
            buf, as_attachment=True, filename=f"facture-{order.number}.pdf",
            content_type="application/pdf",
        )
