from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import SellerApplication, SellerProfile
from .serializers import SellerApplicationSerializer, SellerProfileSerializer
from .services import (
    approve_application,
    reject_application,
    suspend_seller,
    reactivate_seller,
)


# ------------------------------------------------------------- APPLICATIONS

class AdminSellerApplicationListView(APIView):
    """GET /api/admin/seller-applications/ (filtres: status)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = SellerApplication.objects.select_related("applicant", "reviewed_by").prefetch_related("desired_categories")
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        return Response(SellerApplicationSerializer(qs.order_by("-created_at"), many=True).data)


class AdminSellerApplicationDetailView(APIView):
    """GET/DELETE /api/admin/seller-applications/<id>/."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        a = get_object_or_404(SellerApplication, pk=pk)
        return Response(SellerApplicationSerializer(a).data)

    def delete(self, request, pk):
        a = get_object_or_404(SellerApplication, pk=pk)
        if a.status == SellerApplication.Status.APPROVED:
            return Response(
                {"detail": "Impossible de supprimer une candidature approuvee (vendeur existant)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        a.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminSellerApplicationApproveView(APIView):
    """POST /api/admin/seller-applications/<id>/approve/."""
    permission_classes = [IsManager]

    def post(self, request, pk):
        a = get_object_or_404(SellerApplication, pk=pk)
        try:
            profile = approve_application(a, request.user)
        except Exception as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        a.refresh_from_db()
        return Response({
            "application": SellerApplicationSerializer(a).data,
            "seller_profile": SellerProfileSerializer(profile).data if profile else None,
        })


class AdminSellerApplicationRejectView(APIView):
    """POST /api/admin/seller-applications/<id>/reject/  body: {"reason": "..."}."""
    permission_classes = [IsManager]

    def post(self, request, pk):
        a = get_object_or_404(SellerApplication, pk=pk)
        reason = request.data.get("reason", "")
        try:
            reject_application(a, request.user, reason)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(SellerApplicationSerializer(a).data)


class AdminSellerApplicationMarkInReviewView(APIView):
    """POST /api/admin/seller-applications/<id>/mark-in-review/."""
    permission_classes = [IsManager]

    def post(self, request, pk):
        a = get_object_or_404(SellerApplication, pk=pk)
        if a.status not in (SellerApplication.Status.PENDING, SellerApplication.Status.IN_REVIEW):
            return Response(
                {"detail": "Seule une candidature en attente peut passer en revue."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        a.status = SellerApplication.Status.IN_REVIEW
        a.save(update_fields=["status", "updated_at"])
        return Response(SellerApplicationSerializer(a).data)


# ------------------------------------------------------------- SELLERS

class AdminSellerListView(APIView):
    """GET /api/admin/sellers/ (filtres: status)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = SellerProfile.objects.select_related("user").order_by("-created_at")
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        return Response(SellerProfileSerializer(qs, many=True).data)


class AdminSellerDetailView(APIView):
    """GET /api/admin/sellers/<id>/."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        p = get_object_or_404(SellerProfile, pk=pk)
        return Response(SellerProfileSerializer(p).data)


class AdminSellerSuspendView(APIView):
    """POST /api/admin/sellers/<id>/suspend/  body: {"reason": "..."}."""
    permission_classes = [IsManager]

    def post(self, request, pk):
        p = get_object_or_404(SellerProfile, pk=pk)
        reason = request.data.get("reason", "")
        try:
            suspend_seller(p, request.user, reason)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(SellerProfileSerializer(p).data)


class AdminSellerReactivateView(APIView):
    """POST /api/admin/sellers/<id>/reactivate/."""
    permission_classes = [IsManager]

    def post(self, request, pk):
        p = get_object_or_404(SellerProfile, pk=pk)
        reactivate_seller(p, request.user)
        return Response(SellerProfileSerializer(p).data)

class AdminSellerCreateDirectView(APIView):
    '''POST /api/admin/sellers/create/ — creer un vendeur directement.'''
    permission_classes = [IsManager]

    def post(self, request):
        from .services import create_seller_direct
        try:
            profile, user, pwd = create_seller_direct(
                email=request.data.get('email', ''),
                commercial_name=request.data.get('commercial_name', ''),
                manager_name=request.data.get('manager_name', ''),
                phone=request.data.get('phone', ''),
                country=request.data.get('country', ''),
                city=request.data.get('city', ''),
                address=request.data.get('address', ''),
                description=request.data.get('description', ''),
                password=request.data.get('password') or None,
            )
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({
            'seller_profile': SellerProfileSerializer(profile).data,
            'user_id': user.id,
            'password_used': pwd if not request.data.get('password') else None,
        }, status=status.HTTP_201_CREATED)


class AdminSellerStatsView(APIView):
    """GET /api/admin/sellers/stats/ - stats globales pour dashboard."""
    permission_classes = [IsManager]

    def get(self, request):
        from apps.products.models import Product
        from apps.reviews.models import Review
        from django.db.models import Avg

        total = SellerProfile.objects.count()
        active = SellerProfile.objects.filter(status=SellerProfile.Status.ACTIVE).count()
        suspended = SellerProfile.objects.filter(status=SellerProfile.Status.SUSPENDED).count()
        pending = SellerApplication.objects.filter(status=SellerApplication.Status.PENDING).count()
        products_published = Product.objects.filter(
            is_active=True, moderation_status=Product.ModerationStatus.APPROVED
        ).count()
        avg_global = Review.objects.filter(is_approved=True).aggregate(avg=Avg("rating"))["avg"]

        return Response({
            "total": total,
            "active": active,
            "suspended": suspended,
            "pending": pending,
            "products_published": products_published,
            "reviews_avg_global": round(float(avg_global), 2) if avg_global else None,
        })


class AdminSellerReviewsView(APIView):
    """GET /api/admin/sellers/<id>/reviews/?rating=5&date_from=..."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        from apps.reviews.models import Review
        from django.utils.dateparse import parse_date

        qs = Review.objects.filter(
            product__seller_id=pk, is_approved=True
        ).select_related("user", "product").order_by("-created_at")

        rating = request.query_params.get("rating")
        if rating and rating.isdigit():
            qs = qs.filter(rating=int(rating))

        date_from = request.query_params.get("date_from")
        if date_from:
            d = parse_date(date_from)
            if d:
                qs = qs.filter(created_at__gte=d)

        date_to = request.query_params.get("date_to")
        if date_to:
            d = parse_date(date_to)
            if d:
                qs = qs.filter(created_at__lte=d)

        return Response([{
            "id": r.id,
            "rating": r.rating,
            "comment": r.comment,
            "user_email": r.user.email if r.user else None,
            "product_name": r.product.name if r.product else None,
            "product_id": r.product_id,
            "created_at": r.created_at,
        } for r in qs[:200]])
