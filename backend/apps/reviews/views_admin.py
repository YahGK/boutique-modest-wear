from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import Review
from .serializers_admin import ReviewAdminSerializer


class AdminReviewListView(APIView):
    """GET /api/admin/reviews/ (filtres: is_approved, product, user)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = Review.objects.select_related("product", "user").order_by("-created_at")
        if request.query_params.get("is_approved") in ("true", "false"):
            qs = qs.filter(is_approved=request.query_params["is_approved"] == "true")
        if request.query_params.get("product"):
            qs = qs.filter(product_id=request.query_params["product"])
        if request.query_params.get("user"):
            qs = qs.filter(user__email__icontains=request.query_params["user"])
        return Response(ReviewAdminSerializer(qs, many=True).data)


class AdminReviewApproveView(APIView):
    """POST /api/admin/reviews/<id>/approve/"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        r = get_object_or_404(Review, pk=pk)
        r.is_approved = True
        r.save(update_fields=["is_approved"])
        return Response(ReviewAdminSerializer(r).data)


class AdminReviewRejectView(APIView):
    """POST /api/admin/reviews/<id>/reject/"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        r = get_object_or_404(Review, pk=pk)
        r.is_approved = False
        r.save(update_fields=["is_approved"])
        return Response(ReviewAdminSerializer(r).data)


class AdminReviewDeleteView(APIView):
    """DELETE /api/admin/reviews/<id>/"""
    permission_classes = [IsManager]

    def delete(self, request, pk):
        r = get_object_or_404(Review, pk=pk)
        r.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)