from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import Coupon


class AdminCouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = (
            "id", "code", "description", "discount_type", "discount_value",
            "min_purchase_amount", "max_uses", "used_count",
            "applicable_genres", "valid_from", "valid_until",
            "is_active", "created_at",
        )
        read_only_fields = ("id", "used_count", "created_at")


class AdminCouponListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = Coupon.objects.all().order_by("-created_at")
        return Response(AdminCouponSerializer(qs, many=True).data)

    def post(self, request):
        serializer = AdminCouponSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class AdminCouponDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk):
        coupon = get_object_or_404(Coupon, pk=pk)
        return Response(AdminCouponSerializer(coupon).data)

    def patch(self, request, pk):
        coupon = get_object_or_404(Coupon, pk=pk)
        serializer = AdminCouponSerializer(coupon, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        coupon = get_object_or_404(Coupon, pk=pk)
        coupon.is_active = False
        coupon.save(update_fields=["is_active"])
        return Response(status=status.HTTP_204_NO_CONTENT)
