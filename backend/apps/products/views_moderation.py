from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.notifications.utils import notify
from .models import Product, ProductModerationHistory
from .serializers_moderation import (
    ProductModerationSerializer,
    ProductModerationHistorySerializer,
)
from .services_moderation import (
    approve_product,
    reject_product,
    request_changes_product,
    suspend_product,
)


class AdminModerationListView(APIView):
    """
    GET /api/admin/product-moderation/
    Filtres : ?moderation_status=...  ?seller=<id>  ?category=<id>  ?search=...
    """
    permission_classes = [IsManager]

    def get(self, request):
        qs = Product.objects.select_related("seller").all().order_by("-updated_at")

        if request.query_params.get("moderation_status"):
            qs = qs.filter(moderation_status=request.query_params["moderation_status"])
        if request.query_params.get("seller"):
            qs = qs.filter(seller_id=request.query_params["seller"])
        if request.query_params.get("category"):
            qs = qs.filter(category_id=request.query_params["category"])
        if request.query_params.get("search"):
            qs = qs.filter(name__icontains=request.query_params["search"])

        return Response(ProductModerationSerializer(qs[:200], many=True).data)


class AdminModerationDetailView(APIView):
    """GET /api/admin/product-moderation/<id>/"""
    permission_classes = [IsManager]

    def get(self, request, pk):
        p = get_object_or_404(Product.objects.select_related("seller"), pk=pk)
        return Response(ProductModerationSerializer(p).data)


class AdminModerationApproveView(APIView):
    """POST /api/admin/product-moderation/<id>/approve/"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        p = get_object_or_404(Product, pk=pk)
        note = request.data.get("note", "")
        product, _ = approve_product(p, request.user, note=note)
        _notify_seller(product, "Produit approuve", f"Votre produit '{product.name}' est publie.")
        return Response(ProductModerationSerializer(product).data)


class AdminModerationRejectView(APIView):
    """POST /api/admin/product-moderation/<id>/reject/  body: {"reason": "...", "note": "..."}"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        p = get_object_or_404(Product, pk=pk)
        reason = request.data.get("reason", "")
        note = request.data.get("note", "")
        try:
            product, _ = reject_product(p, request.user, reason=reason, note=note)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        _notify_seller(product, "Produit refuse", f"Produit '{product.name}' refuse : {reason}")
        return Response(ProductModerationSerializer(product).data)


class AdminModerationRequestChangesView(APIView):
    """POST /api/admin/product-moderation/<id>/request-changes/  body: {"note": "..."}"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        p = get_object_or_404(Product, pk=pk)
        note = request.data.get("note", "")
        try:
            product, _ = request_changes_product(p, request.user, note=note)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        _notify_seller(product, "Modifications demandees", f"Produit '{product.name}' : {note}")
        return Response(ProductModerationSerializer(product).data)


class AdminModerationSuspendView(APIView):
    """POST /api/admin/product-moderation/<id>/suspend/  body: {"reason": "...", "note": "..."}"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        p = get_object_or_404(Product, pk=pk)
        reason = request.data.get("reason", "")
        note = request.data.get("note", "")
        try:
            product, _ = suspend_product(p, request.user, reason=reason, note=note)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        _notify_seller(product, "Produit suspendu", f"Produit '{product.name}' suspendu : {reason}")
        return Response(ProductModerationSerializer(product).data)


class AdminModerationHistoryView(APIView):
    """GET /api/admin/product-moderation/<id>/history/"""
    permission_classes = [IsManager]

    def get(self, request, pk):
        p = get_object_or_404(Product, pk=pk)
        qs = ProductModerationHistory.objects.filter(product=p).select_related("changed_by").order_by("-created_at")
        return Response(ProductModerationHistorySerializer(qs, many=True).data)


def _notify_seller(product, title, message):
    if not product.seller_id or not getattr(product.seller, "user_id", None):
        return
    try:
        notify(
            product.seller.user,
            kind="product_moderation",
            title=title,
            message=message,
            link="/vendeur/produits",
        )
    except Exception:
        pass