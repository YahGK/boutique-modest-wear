from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import Product, ProductImage
from .serializers_admin import AdminProductSerializer, AdminProductImageSerializer


class AdminProductListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = Product.objects.all().order_by("-created_at").prefetch_related(
            "variants", "categories", "occasions", "images"
        )
        if request.query_params.get("q"):
            qs = qs.filter(name__icontains=request.query_params["q"])
        if request.query_params.get("genre"):
            qs = qs.filter(genre=request.query_params["genre"])
        return Response(AdminProductSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AdminProductSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        return Response(AdminProductSerializer(product).data, status=status.HTTP_201_CREATED)


class AdminProductDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk):
        product = get_object_or_404(Product, pk=pk)
        return Response(AdminProductSerializer(product).data)

    def patch(self, request, pk):
        product = get_object_or_404(Product, pk=pk)
        serializer = AdminProductSerializer(product, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(AdminProductSerializer(product).data)

    def delete(self, request, pk):
        product = get_object_or_404(Product, pk=pk)
        product.is_active = False
        product.save(update_fields=["is_active"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminProductImageUploadView(APIView):
    """POST /api/admin/products/<id>/images/ — multipart: image=<file>, alt_text, is_main."""
    permission_classes = [IsManager]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        product = get_object_or_404(Product, pk=pk)
        file = request.FILES.get("image") or request.FILES.get("file")
        if not file:
            return Response(
                {"detail": "Fichier image manquant (champ 'image')."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        is_main_raw = str(request.data.get("is_main", "")).lower()
        is_main = is_main_raw in ("true", "1", "yes", "on")
        if not product.images.exists():
            is_main = True

        if is_main:
            product.images.update(is_main=False)

        img = ProductImage.objects.create(
            product=product,
            image=file,
            alt_text=request.data.get("alt_text", "") or product.name,
            is_main=is_main,
            order=product.images.count(),
        )
        return Response(AdminProductImageSerializer(img).data, status=status.HTTP_201_CREATED)


class AdminProductImageDeleteView(APIView):
    """DELETE /api/admin/products/<id>/images/<image_id>/"""
    permission_classes = [IsManager]

    def delete(self, request, pk, image_id):
        img = get_object_or_404(ProductImage, pk=image_id, product_id=pk)
        was_main = img.is_main
        img.delete()
        if was_main:
            nxt = ProductImage.objects.filter(product_id=pk).order_by("order").first()
            if nxt:
                nxt.is_main = True
                nxt.save(update_fields=["is_main"])
        return Response(status=status.HTTP_204_NO_CONTENT)