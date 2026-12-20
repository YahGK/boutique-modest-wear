from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import SellerStore
from .serializers import SellerStoreSerializer


class AdminStoreListView(APIView):
    """GET /api/admin/stores/ (filtres: is_active, seller)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = SellerStore.objects.select_related("seller").prefetch_related("categories")
        if request.query_params.get("is_active") in ("true", "false"):
            qs = qs.filter(is_active=request.query_params["is_active"] == "true")
        if request.query_params.get("seller"):
            qs = qs.filter(seller_id=request.query_params["seller"])
        return Response(SellerStoreSerializer(qs.order_by("name"), many=True).data)


class AdminStoreDetailView(APIView):
    """GET /api/admin/stores/<id>/."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        s = get_object_or_404(SellerStore, pk=pk)
        return Response(SellerStoreSerializer(s).data)


class AdminStoreToggleActiveView(APIView):
    """POST /api/admin/stores/<id>/toggle-active/."""
    permission_classes = [IsManager]

    def post(self, request, pk):
        s = get_object_or_404(SellerStore, pk=pk)
        s.is_active = not s.is_active
        s.save(update_fields=["is_active", "updated_at"])
        return Response(SellerStoreSerializer(s).data)