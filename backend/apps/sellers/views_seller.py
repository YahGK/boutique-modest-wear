from datetime import timedelta
from decimal import Decimal

from django.db.models import Sum, Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.orders.models import Order, SubOrder
from apps.products.models import Product, ProductImage
from apps.payouts.models import SellerBalance
from apps.payouts.services import get_or_create_balance
from apps.subscriptions.models import SubscriptionPlan, SellerSubscription, SubscriptionPayment
from apps.stores.models import SellerStore
from .permissions import IsVendeur
from .serializers_seller import (
    SellerProductSerializer, SellerProductImageSerializer,
    SellerSubOrderListSerializer, SellerSubOrderDetailSerializer,
    SellerPlanSerializer, SellerSubscriptionSerializer,
    SellerStoreSerializer,
)


def _profile(request):
    """Retourne le SellerProfile du user connecte (leve si absent)."""
    return request.user.seller_profile


# ============================================================ DASHBOARD

class SellerDashboardView(APIView):
    """GET /api/seller/dashboard/ — KPIs + ventes 7j + recents."""
    permission_classes = [IsVendeur]

    def get(self, request):
        profile = _profile(request)
        now = timezone.now()
        thirty_days_ago = now - timedelta(days=30)

        suborders = SubOrder.objects.filter(seller=profile)
        products = Product.objects.filter(seller=profile)

        paid_statuses = ["confirmee", "en_preparation", "expediee", "livree"]

        # Revenus : on utilise seller_payout_total (net vendeur)
        total_revenue = suborders.filter(status__in=paid_statuses).aggregate(
            s=Sum("seller_payout_total")
        )["s"] or Decimal("0.00")

        revenue_30d = suborders.filter(
            status__in=paid_statuses, created_at__gte=thirty_days_ago
        ).aggregate(s=Sum("seller_payout_total"))["s"] or Decimal("0.00")

        orders_count = suborders.count()
        orders_in_progress = suborders.filter(
            status__in=["confirmee", "en_preparation", "expediee"]
        ).count()

        products_count = products.count()
        products_active = products.filter(
            moderation_status="approved", is_active=True
        ).count()
        products_pending_mod = products.filter(
            moderation_status__in=["pending", "in_review"]
        ).count()
        products_rejected = products.filter(moderation_status="rejected").count()

        # Balance
        balance = get_or_create_balance(profile)
        balance_pending = str(balance.pending_amount)
        balance_available = str(balance.available_amount)
        total_earned = str(balance.total_earned)
        total_paid_out = str(balance.total_paid_out)

        # Abonnement actif
        active_sub = SellerSubscription.objects.filter(
            seller=profile, status="active", expires_at__gte=now
        ).select_related("plan").order_by("-started_at").first()
        sub_plan_name = active_sub.plan.name if active_sub and active_sub.plan_id else None
        sub_expires_at = active_sub.expires_at.isoformat() if active_sub else None
        sub_status = active_sub.status if active_sub else "none"

        # Graphique 7 jours
        sales_by_day = []
        for i in range(7):
            day = (now - timedelta(days=i)).date()
            qs = suborders.filter(
                created_at__date=day, status__in=paid_statuses
            ).aggregate(s=Sum("seller_payout_total"), c=Count("id"))
            sales_by_day.append({
                "date": day.isoformat(),
                "total": str(qs["s"] or "0"),
                "orders": qs["c"] or 0,
            })
        sales_by_day.reverse()

        # 5 dernieres commandes
        recent_orders = []
        for sub in suborders.select_related("order", "order__user").order_by("-created_at")[:5]:
            recent_orders.append({
                "id": sub.id,
                "number": sub.number,
                "status": sub.status,
                "total": str(sub.total),
                "seller_payout_total": str(sub.seller_payout_total),
                "customer_email": sub.order.user.email if sub.order_id and sub.order.user_id else None,
                "created_at": sub.created_at.isoformat() if sub.created_at else None,
            })

        # Produits en attente (5)
        pending_products = []
        for p in products.filter(moderation_status__in=["pending", "in_review"]).order_by("-updated_at")[:5]:
            pending_products.append({
                "id": p.id,
                "name": p.name,
                "moderation_status": p.moderation_status,
                "updated_at": p.updated_at.isoformat() if p.updated_at else None,
            })

        return Response({
            "kpis": {
                "total_revenue": str(total_revenue),
                "revenue_30d": str(revenue_30d),
                "orders_count": orders_count,
                "orders_in_progress": orders_in_progress,
                "products_count": products_count,
                "products_active": products_active,
                "products_pending_moderation": products_pending_mod,
                "products_rejected": products_rejected,
                "balance_pending": balance_pending,
                "balance_available": balance_available,
                "total_earned": total_earned,
                "total_paid_out": total_paid_out,
                "subscription_status": sub_status,
                "subscription_plan": sub_plan_name,
                "subscription_expires_at": sub_expires_at,
            },
            "sales_by_day": sales_by_day,
            "recent_orders": recent_orders,
            "pending_products": pending_products,
        })


# ============================================================ PRODUITS

class SellerProductListCreateView(APIView):
    """GET / POST /api/seller/products/"""
    permission_classes = [IsVendeur]

    def get(self, request):
        profile = _profile(request)
        qs = Product.objects.filter(seller=profile).order_by("-created_at").prefetch_related("images")
        if request.query_params.get("status"):
            qs = qs.filter(moderation_status=request.query_params["status"])
        if request.query_params.get("q"):
            qs = qs.filter(name__icontains=request.query_params["q"])
        return Response(SellerProductSerializer(qs, many=True, context={"request": request}).data)

    def post(self, request):
        profile = _profile(request)
        serializer = SellerProductSerializer(
            data=request.data, context={"seller": profile, "request": request}
        )
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        return Response(
            SellerProductSerializer(product, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class SellerProductDetailView(APIView):
    """GET / PATCH / DELETE /api/seller/products/<id>/"""
    permission_classes = [IsVendeur]

    def _get(self, request, pk):
        profile = _profile(request)
        return get_object_or_404(Product, pk=pk, seller=profile)

    def get(self, request, pk):
        p = self._get(request, pk)
        return Response(SellerProductSerializer(p, context={"request": request}).data)

    def patch(self, request, pk):
        p = self._get(request, pk)
        profile = _profile(request)
        serializer = SellerProductSerializer(
            p, data=request.data, partial=True,
            context={"seller": profile, "request": request},
        )
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        return Response(SellerProductSerializer(product, context={"request": request}).data)

    def delete(self, request, pk):
        p = self._get(request, pk)
        p.is_active = False
        p.save(update_fields=["is_active"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class SellerProductImageUploadView(APIView):
    """POST /api/seller/products/<id>/images/ (multipart: image=<file>)."""
    permission_classes = [IsVendeur]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        profile = _profile(request)
        product = get_object_or_404(Product, pk=pk, seller=profile)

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
        return Response(SellerProductImageSerializer(img).data, status=status.HTTP_201_CREATED)


class SellerProductImageDeleteView(APIView):
    """DELETE /api/seller/products/<id>/images/<image_id>/"""
    permission_classes = [IsVendeur]

    def delete(self, request, pk, image_id):
        profile = _profile(request)
        product = get_object_or_404(Product, pk=pk, seller=profile)
        img = get_object_or_404(ProductImage, pk=image_id, product=product)
        was_main = img.is_main
        img.delete()
        if was_main:
            nxt = ProductImage.objects.filter(product=product).order_by("order").first()
            if nxt:
                nxt.is_main = True
                nxt.save(update_fields=["is_main"])
        return Response(status=status.HTTP_204_NO_CONTENT)


# ============================================================ COMMANDES

class SellerOrderListView(APIView):
    """GET /api/seller/orders/ (filtres: status)."""
    permission_classes = [IsVendeur]

    def get(self, request):
        profile = _profile(request)
        qs = SubOrder.objects.filter(seller=profile).select_related(
            "order", "order__user"
        ).order_by("-created_at")
        if request.query_params.get("status"):
            qs = qs.filter(status=request.query_params["status"])
        return Response(SellerSubOrderListSerializer(qs[:200], many=True).data)


class SellerOrderDetailView(APIView):
    """GET /api/seller/orders/<id>/ — detail (items + mesures client)."""
    permission_classes = [IsVendeur]

    def get(self, request, pk):
        profile = _profile(request)
        sub = get_object_or_404(
            SubOrder.objects.select_related("order", "order__user").prefetch_related("items__product"),
            pk=pk, seller=profile,
        )
        return Response(SellerSubOrderDetailSerializer(sub).data)


# ============================================================ ABONNEMENT

class SellerSubscriptionView(APIView):
    """GET /api/seller/subscription/ — abonnement actif + plans disponibles."""
    permission_classes = [IsVendeur]

    def get(self, request):
        profile = _profile(request)
        now = timezone.now()
        active = SellerSubscription.objects.filter(
            seller=profile, status="active", expires_at__gte=now
        ).select_related("plan").order_by("-started_at").first()
        plans = SubscriptionPlan.objects.filter(is_active=True).order_by("order", "price")
        return Response({
            "active": SellerSubscriptionSerializer(active).data if active else None,
            "plans": SellerPlanSerializer(plans, many=True).data,
        })


class SellerSubscriptionSubscribeView(APIView):
    """POST /api/seller/subscription/subscribe/ — souscrire a un plan.
    body: {"plan_id": <id>}
    """
    permission_classes = [IsVendeur]

    def post(self, request):
        profile = _profile(request)
        plan_id = request.data.get("plan_id")
        if not plan_id:
            return Response({"detail": "plan_id obligatoire."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            plan = SubscriptionPlan.objects.get(pk=plan_id, is_active=True)
        except SubscriptionPlan.DoesNotExist:
            return Response({"detail": "Plan introuvable ou inactif."}, status=status.HTTP_404_NOT_FOUND)

        now = timezone.now()
        expires = now + timedelta(days=plan.duration_days or 30)

        # Annule les abonnements actifs precedents
        SellerSubscription.objects.filter(
            seller=profile, status="active"
        ).update(status="cancelled", cancelled_at=now)

        sub = SellerSubscription.objects.create(
            seller=profile,
            plan=plan,
            started_at=now,
            expires_at=expires,
            status="active",
            auto_renew=False,
        )
        SubscriptionPayment.objects.create(
            subscription=sub,
            amount=plan.price,
            reference=f"SUB-{sub.id}-{now.strftime('%Y%m%d')}",
            note="Paiement d'abonnement vendeur",
        )
        return Response(
            SellerSubscriptionSerializer(sub).data,
            status=status.HTTP_201_CREATED,
        )


# ============================================================ BOUTIQUE

class SellerStoreView(APIView):
    """GET / PATCH /api/seller/store/"""
    permission_classes = [IsVendeur]

    def _get_store(self, request):
        profile = _profile(request)
        store, _ = SellerStore.objects.get_or_create(
            seller=profile,
            defaults={"name": profile.commercial_name, "slug": profile.commercial_name.lower().replace(" ", "-")[:80]},
        )
        return store

    def get(self, request):
        store = self._get_store(request)
        return Response(SellerStoreSerializer(store, context={"request": request}).data)

    def patch(self, request):
        store = self._get_store(request)
        serializer = SellerStoreSerializer(store, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(SellerStoreSerializer(store, context={"request": request}).data)