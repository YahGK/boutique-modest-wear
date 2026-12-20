from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Cart, CartItem
from .serializers import CartSerializer, AddToCartSerializer, UpdateCartItemSerializer


class CartView(APIView):
    """GET /api/cart/ ? renvoie le panier de l'utilisateur (cr?? ? la demande)."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        return Response(CartSerializer(cart).data)


class CartItemCreateView(APIView):
    """POST /api/cart/items/ ? ajoute un article au panier (mesures valid?es)."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = AddToCartSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        cart, _ = Cart.objects.get_or_create(user=request.user)
        variant = data["_variant"]
        product = data["_product"]
        qty = data["quantity"]
        measurements = data["_measurements"]

        # Fusionner avec un item existant (m?me produit + m?me variante + m?mes mesures)
        existing = CartItem.objects.filter(
            cart=cart, product=product, variant=variant, measurements=measurements
        ).first()
        if existing:
            new_qty = existing.quantity + qty
            if new_qty > variant.stock:
                return Response(
                    {"quantity": [f"Stock insuffisant (disponible : {variant.stock})."]},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            existing.quantity = new_qty
            existing.save(update_fields=["quantity"])
            item = existing
        else:
            item = CartItem.objects.create(
                cart=cart, product=product, variant=variant,
                quantity=qty, measurements=measurements,
            )

        return Response(CartSerializer(cart).data, status=status.HTTP_201_CREATED)


class CartItemDetailView(APIView):
    """PATCH /api/cart/items/<id>/ ? modifie la quantit?. DELETE ? retire l'article."""
    permission_classes = [IsAuthenticated]

    def _get_item(self, request, pk):
        return get_object_or_404(CartItem, pk=pk, cart__user=request.user)

    def patch(self, request, pk):
        item = self._get_item(request, pk)
        serializer = UpdateCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_qty = serializer.validated_data["quantity"]
        if item.variant and new_qty > item.variant.stock:
            return Response(
                {"quantity": [f"Stock insuffisant (disponible : {item.variant.stock})."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        item.quantity = new_qty
        item.save(update_fields=["quantity"])
        return Response(CartSerializer(item.cart).data)

    def delete(self, request, pk):
        item = self._get_item(request, pk)
        cart = item.cart
        item.delete()
        return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)
