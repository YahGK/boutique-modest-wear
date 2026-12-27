from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.products.models import Product
from .models import Review
from .serializers import ReviewSerializer


class ProductReviewListCreateView(APIView):
    """
    GET  /api/products/<slug>/reviews/  → liste des avis approuvés (public)
    POST /api/products/<slug>/reviews/  → créer un avis (auth requis, 1/user)
    """

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated()]
        return [AllowAny()]

    def get(self, request, slug):
        product = get_object_or_404(Product, slug=slug, is_active=True)
        qs = product.reviews.filter(is_approved=True)
        return Response(ReviewSerializer(qs, many=True).data)

    def post(self, request, slug):
        product = get_object_or_404(Product, slug=slug, is_active=True)
        if Review.objects.filter(product=product, user=request.user).exists():
            return Response(
                {"detail": "Vous avez déjà laissé un avis sur ce produit."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = ReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(product=product, user=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
