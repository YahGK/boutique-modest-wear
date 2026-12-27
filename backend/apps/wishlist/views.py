from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.products.models import Product
from .models import WishlistItem
from .serializers import WishlistItemSerializer


class WishlistListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = WishlistItem.objects.filter(user=request.user).select_related("product").prefetch_related(
            "product__images", "product__variants", "product__categories", "product__reviews"
        )
        return Response(
            WishlistItemSerializer(qs, many=True, context={"request": request}).data
        )

    def post(self, request):
        slug = request.data.get("product_slug")
        if not slug:
            return Response(
                {"product_slug": ["Ce champ est requis."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        product = get_object_or_404(Product, slug=slug, is_active=True)
        item, created = WishlistItem.objects.get_or_create(
            user=request.user, product=product
        )
        return Response(
            WishlistItemSerializer(item, context={"request": request}).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class WishlistItemDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, product_slug):
        item = WishlistItem.objects.filter(
            user=request.user, product__slug=product_slug
        ).first()
        if not item:
            return Response({"detail": "Introuvable."}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
