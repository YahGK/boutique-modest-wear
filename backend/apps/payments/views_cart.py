"""Vue publique : methodes de paiement filtrees par les boutiques du panier."""
from django.db.models import Q
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import PaymentMethod
from .serializers import PaymentMethodSerializer


class PaymentMethodForCartView(APIView):
    """GET /api/payments/payment-methods/for-cart/

    Renvoie uniquement les methodes de paiement des boutiques presentes
    dans le panier de l'utilisateur connecte.

    - Si le panier contient des produits de boutiques -> methodes de ces boutiques
    - Si le panier contient uniquement des produits plateforme -> methodes legacy
    - Si le panier est vide ou user non connecte -> liste vide
    """

    def get(self, request):
        if not request.user.is_authenticated:
            return Response([])

        qs = PaymentMethod.objects.filter(is_active=True).order_by("display_order", "name")

        try:
            from apps.cart.models import Cart
            from apps.products.models import Product
            from apps.stores.models import SellerStore

            cart = Cart.objects.filter(user=request.user).first()
            if not cart:
                return Response([])

            product_ids = list(cart.items.values_list("product_id", flat=True))
            if not product_ids:
                return Response([])

            # Recupere les vendeurs des produits du panier (ignore les produits plateforme)
            seller_ids = list(
                Product.objects
                .filter(id__in=product_ids, seller__isnull=False)
                .values_list("seller_id", flat=True)
            )

            if seller_ids:
                stores = SellerStore.objects.filter(seller_id__in=seller_ids)
                if stores.exists():
                    qs = qs.filter(store__in=stores)
                else:
                    return Response([])
            else:
                # Panier ne contient que des produits plateforme -> methodes legacy
                qs = qs.filter(store__isnull=True)
        except Exception:
            # En cas d'erreur, on ne casse pas le checkout : on renvoie tout
            pass

        return Response(
            PaymentMethodSerializer(qs, many=True, context={"request": request}).data
        )

class PaymentMethodForOrderView(APIView):
    """GET /api/payments/orders/<order_number>/payment-methods/

    Renvoie uniquement les methodes de paiement des boutiques concernees
    par cette commande (via ses suborders).

    - Commande avec vendeurs -> methodes de ces boutiques
    - Commande uniquement plateforme -> methodes legacy
    - Order inexistante / pas au user -> 404
    """

    def get(self, request, order_number):
        from django.shortcuts import get_object_or_404
        from rest_framework.permissions import IsAuthenticated
        from apps.orders.models import Order
        from apps.stores.models import SellerStore

        if not request.user.is_authenticated:
            return Response([])

        order = get_object_or_404(Order, number=order_number, user=request.user)

        qs = PaymentMethod.objects.filter(is_active=True).order_by("display_order", "name")

        seller_ids = list(
            order.suborders
            .filter(seller__isnull=False)
            .values_list("seller_id", flat=True)
            .distinct()
        )

        if seller_ids:
            stores = SellerStore.objects.filter(seller_id__in=seller_ids)
            if stores.exists():
                qs = qs.filter(store__in=stores)
            else:
                qs = qs.filter(store__isnull=True)
        else:
            qs = qs.filter(store__isnull=True)

        return Response(
            PaymentMethodSerializer(qs, many=True, context={"request": request}).data
        )