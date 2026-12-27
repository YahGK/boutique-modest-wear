from decimal import Decimal
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Coupon
from .serializers import CouponValidateSerializer


class CouponValidateView(APIView):
    """
    POST /api/promotions/coupons/validate/
    Body: { "code": "SOL5", "subtotal": 100.00, "genres": ["femme"] }
    Retourne { valid, discount_amount, message }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CouponValidateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        code = serializer.validated_data["code"].upper()
        subtotal = serializer.validated_data.get("subtotal")
        genres = serializer.validated_data.get("genres") or []

        try:
            coupon = Coupon.objects.get(code__iexact=code)
        except Coupon.DoesNotExist:
            return Response(
                {"valid": False, "detail": "Code promo invalide."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not coupon.is_valid_now():
            return Response(
                {"valid": False, "detail": "Ce code promo n'est plus valide."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if coupon.applicable_genres and genres:
            if not any(g in coupon.applicable_genres for g in genres):
                return Response(
                    {"valid": False, "detail": "Ce code n'est pas applicable à votre panier."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if subtotal is not None and coupon.min_purchase_amount:
            if Decimal(str(subtotal)) < coupon.min_purchase_amount:
                return Response(
                    {
                        "valid": False,
                        "detail": f"Montant minimum requis : {coupon.min_purchase_amount} €.",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        discount = Decimal("0.00")
        if subtotal is not None:
            sub = Decimal(str(subtotal))
            if coupon.discount_type == Coupon.DiscountType.PERCENT:
                discount = (sub * coupon.discount_value / Decimal("100")).quantize(Decimal("0.01"))
            else:
                discount = min(coupon.discount_value, sub)

        return Response({
            "valid": True,
            "code": coupon.code,
            "discount_type": coupon.discount_type,
            "discount_value": str(coupon.discount_value),
            "discount_amount": str(discount),
            "message": "Code appliqué.",
        })
