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


class AdminStoreStatsView(APIView):
    """GET /api/admin/stores/stats/"""
    permission_classes = [IsManager]

    def get(self, request):
        from apps.products.models import Product
        from apps.reviews.models import Review
        from django.db.models import Avg

        total = SellerStore.objects.count()
        active = SellerStore.objects.filter(is_active=True).count()
        suspended = SellerStore.objects.filter(is_active=False).count()
        products_published = Product.objects.filter(
            is_active=True,
            moderation_status=Product.ModerationStatus.APPROVED,
        ).count()
        avg = Review.objects.filter(is_approved=True).aggregate(avg=Avg("rating"))["avg"]

        return Response({
            "total": total,
            "active": active,
            "suspended": suspended,
            "products_published": products_published,
            "reviews_avg_global": round(float(avg), 2) if avg else None,
        })


class AdminStoreReviewsView(APIView):
    """GET /api/admin/stores/<id>/reviews/?rating=5&date_from=...&date_to=..."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        from apps.reviews.models import Review
        from django.utils.dateparse import parse_date

        store = get_object_or_404(SellerStore, pk=pk)
        qs = Review.objects.filter(
            product__seller=store.seller, is_approved=True
        ).select_related("user", "product").order_by("-created_at")

        rating = request.query_params.get("rating")
        if rating and rating.isdigit():
            qs = qs.filter(rating=int(rating))

        df = request.query_params.get("date_from")
        if df:
            d = parse_date(df)
            if d:
                qs = qs.filter(created_at__gte=d)

        dt = request.query_params.get("date_to")
        if dt:
            d = parse_date(dt)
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


class AdminStoreSuspendView(APIView):
    """POST /api/admin/stores/<id>/suspend/  body: {"reason": "..."}"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        from django.utils import timezone
        from apps.notifications.utils import notify

        store = get_object_or_404(SellerStore, pk=pk)
        reason = ((request.data or {}).get("reason", "") or "").strip()
        if len(reason) < 5:
            return Response(
                {"detail": "Motif requis (minimum 5 caracteres)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        store.is_active = False
        store.suspension_reason = reason
        store.suspended_at = timezone.now()
        store.save(update_fields=["is_active", "suspension_reason", "suspended_at"])

        if getattr(store.seller, "user_id", None):
            try:
                notify(
                    store.seller.user,
                    kind="system",
                    title=f"Boutique suspendue : {store.name}",
                    message=f"Motif : {reason}",
                    link="/vendeur",
                )
            except Exception:
                pass

        return Response({"detail": "Boutique suspendue."})


class AdminStoreReactivateView(APIView):
    """POST /api/admin/stores/<id>/reactivate/"""
    permission_classes = [IsManager]

    def post(self, request, pk):
        store = get_object_or_404(SellerStore, pk=pk)
        store.is_active = True
        store.suspension_reason = ""
        store.suspended_at = None
        store.save(update_fields=["is_active", "suspension_reason", "suspended_at"])
        return Response({"detail": "Boutique reactivee."})
