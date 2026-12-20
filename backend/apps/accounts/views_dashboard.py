"""
Dashboard admin enrichi : KPIs globaux + séries 7 jours + commandes récentes.
Couvre : sales, commissions, subscriptions, sellers, orders, products,
payouts, shipments, disputes.
"""
from datetime import timedelta
from decimal import Decimal

from django.db.models import Sum, Count
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.orders.models import Order, SubOrder
from apps.payments.models import PaymentProof
from apps.products.models import Product, ProductVariant
from .models import User

# Imports lazy pour éviter tout risque de cycle
def _safe(fn, default=0):
    try:
        return fn()
    except Exception:
        return default


class AdminDashboardView(APIView):
    """GET /api/admin/dashboard/ — KPIs consolidés + séries 7 jours + récents."""
    permission_classes = [IsManager]

    def get(self, request):
        now = timezone.now()
        seven_days_ago = now - timedelta(days=7)
        thirty_days_ago = now - timedelta(days=30)

        # --- Commandes payées (revenu) ---
        paid_statuses = [
            Order.Status.PAIEMENT_VERIFIE,
            Order.Status.EN_PREPARATION,
            Order.Status.EXPEDIEE,
            Order.Status.LIVREE,
        ]
        revenue = Order.objects.filter(status__in=paid_statuses).aggregate(
            s=Sum("total")
        )["s"] or Decimal("0.00")
        revenue_30d = Order.objects.filter(
            status__in=paid_statuses, created_at__gte=thirty_days_ago
        ).aggregate(s=Sum("total"))["s"] or Decimal("0.00")

        total_clients = User.objects.filter(role=User.Role.CLIENT).count()
        total_orders = Order.objects.count()

        # --- Files d'attente ---
        pending_orders = Order.objects.filter(
            status__in=[Order.Status.EN_ATTENTE_PAIEMENT, Order.Status.PREUVE_ENVOYEE]
        ).count()
        pending_proofs = PaymentProof.objects.filter(
            status=PaymentProof.Status.EN_ATTENTE
        ).count()

        to_ship = Order.objects.filter(
            status__in=[Order.Status.PAIEMENT_VERIFIE, Order.Status.EN_PREPARATION]
        ).count()

        in_progress = Order.objects.filter(
            status__in=[Order.Status.PAIEMENT_VERIFIE, Order.Status.EN_PREPARATION, Order.Status.EXPEDIEE]
        ).count()

        # --- Produits ---
        available_products = Product.objects.filter(is_active=True).count()
        out_of_stock = ProductVariant.objects.filter(stock=0, is_active=True).count()

        # --- Ventes par jour (7 derniers jours) ---
        sales_by_day = []
        for i in range(7):
            day = (now - timedelta(days=i)).date()
            day_qs = Order.objects.filter(
                created_at__date=day, status__in=paid_statuses
            ).aggregate(s=Sum("total"), c=Count("id"))
            sales_by_day.append({
                "date": day.isoformat(),
                "total": str(day_qs["s"] or "0"),
                "orders": day_qs["c"] or 0,
            })
        sales_by_day.reverse()

        # --- Commissions ---
        commission_total = _safe(
            lambda: str(
                __import__("apps.commissions.models", fromlist=["Commission"]).Commission.objects
                .aggregate(s=Sum("amount"))["s"] or Decimal("0.00")
            ),
            "0.00",
        )
        commission_30d = _safe(
            lambda: str(
                __import__("apps.commissions.models", fromlist=["Commission"]).Commission.objects
                .filter(created_at__gte=thirty_days_ago)
                .aggregate(s=Sum("amount"))["s"] or Decimal("0.00")
            ),
            "0.00",
        )

        # --- Subscriptions ---
        subscriptions_active = _safe(
            lambda: __import__("apps.subscriptions.models", fromlist=["SellerSubscription"])
                .SellerSubscription.objects.filter(status="active", expires_at__gte=now).count(),
            0,
        )
        subscription_revenue_total = _safe(
            lambda: str(
                __import__("apps.subscriptions.models", fromlist=["SubscriptionPayment"])
                .SubscriptionPayment.objects.aggregate(s=Sum("amount"))["s"] or Decimal("0.00")
            ),
            "0.00",
        )

        # --- Sellers ---
        sellers_active = _safe(
            lambda: __import__("apps.sellers.models", fromlist=["SellerProfile"])
                .SellerProfile.objects.filter(status="active").count(),
            0,
        )
        sellers_suspended = _safe(
            lambda: __import__("apps.sellers.models", fromlist=["SellerProfile"])
                .SellerProfile.objects.filter(status="suspended").count(),
            0,
        )
        pending_applications = _safe(
            lambda: __import__("apps.sellers.models", fromlist=["SellerApplication"])
                .SellerApplication.objects.filter(status__in=["pending", "in_review"]).count(),
            0,
        )

        # --- Modération produits ---
        products_pending_mod = _safe(
            lambda: Product.objects.filter(moderation_status__in=["pending", "in_review"]).count(),
            0,
        )
        products_suspended = _safe(
            lambda: Product.objects.filter(moderation_status="suspended").count(),
            0,
        )

        # --- Payouts ---
        payouts_pending_count = _safe(
            lambda: __import__("apps.payouts.models", fromlist=["SellerPayout"])
                .SellerPayout.objects.filter(status__in=["requested", "approved"]).count(),
            0,
        )
        payouts_pending_amount = _safe(
            lambda: str(
                __import__("apps.payouts.models", fromlist=["SellerPayout"])
                .SellerPayout.objects.filter(status__in=["requested", "approved"])
                .aggregate(s=Sum("amount"))["s"] or Decimal("0.00")
            ),
            "0.00",
        )

        # --- Shipments ---
        in_transit_statuses = ["expediee", "en_transit", "en_cours_de_livraison"]
        non_final_statuses = [
            "a_preparer", "en_preparation", "prete_a_expedier",
            "expediee", "en_transit", "en_cours_de_livraison",
            "echec_livraison", "retour_en_cours",
        ]
        shipments_in_transit = _safe(
            lambda: __import__("apps.shipping.models", fromlist=["Shipment"])
                .Shipment.objects.filter(status__in=in_transit_statuses).count(),
            0,
        )
        shipments_late = _safe(
            lambda: __import__("apps.shipping.models", fromlist=["Shipment"])
                .Shipment.objects.filter(
                    status__in=non_final_statuses,
                    created_at__lt=now - timedelta(days=7),
                ).count(),
            0,
        )

        # --- Disputes ---
        disputes_open = _safe(
            lambda: __import__("apps.disputes.models", fromlist=["Dispute"])
                .Dispute.objects.filter(status__in=["ouverte", "en_cours"]).count(),
            0,
        )

        # --- Ventes par vendeur (top 10) ---
        sales_by_seller = []
        try:
            rows = (
                SubOrder.objects.filter(seller__isnull=False)
                .values("seller__commercial_name")
                .annotate(
                    total=Sum("total"),
                    payout_total=Sum("seller_payout_total"),
                    commission_total=Sum("commission_total"),
                    count=Count("id"),
                )
                .order_by("-total")[:10]
            )
            for r in rows:
                sales_by_seller.append({
                    "seller": r["seller__commercial_name"],
                    "total": str(r["total"] or "0"),
                    "payout_total": str(r["payout_total"] or "0"),
                    "commission_total": str(r["commission_total"] or "0"),
                    "suborders": r["count"],
                })
        except Exception:
            sales_by_seller = []

        # --- 10 dernières commandes ---
        recent_orders = []
        try:
            for o in Order.objects.select_related("user").order_by("-created_at")[:10]:
                recent_orders.append({
                    "id": o.id,
                    "number": o.number,
                    "status": o.status,
                    "total": str(o.total),
                    "created_at": o.created_at.isoformat() if o.created_at else None,
                    "user_email": getattr(o.user, "email", None),
                })
        except Exception:
            recent_orders = []

        # --- 5 derniers litiges ---
        recent_disputes = []
        try:
            Dispute = __import__("apps.disputes.models", fromlist=["Dispute"]).Dispute
            for d in Dispute.objects.select_related("user", "order").order_by("-created_at")[:5]:
                recent_disputes.append({
                    "id": d.id,
                    "subject": d.subject,
                    "type": d.type,
                    "status": d.status,
                    "user_email": getattr(d.user, "email", None),
                    "order_number": getattr(d.order, "number", None),
                    "created_at": d.created_at.isoformat() if d.created_at else None,
                })
        except Exception:
            recent_disputes = []

        return Response({
            "kpis": {
                "total_clients": total_clients,
                "total_orders": total_orders,
                "revenue": str(revenue),
                "revenue_30d": str(revenue_30d),
                "pending_orders": pending_orders,
                "pending_proofs": pending_proofs,
                "to_ship": to_ship,
                "in_progress": in_progress,
                "available_products": available_products,
                "out_of_stock": out_of_stock,
                "commission_total": commission_total,
                "commission_30d": commission_30d,
                "subscriptions_active": subscriptions_active,
                "subscription_revenue_total": subscription_revenue_total,
                "sellers_active": sellers_active,
                "sellers_suspended": sellers_suspended,
                "pending_applications": pending_applications,
                "products_pending_moderation": products_pending_mod,
                "products_suspended": products_suspended,
                "payouts_pending_count": payouts_pending_count,
                "payouts_pending_amount": payouts_pending_amount,
                "shipments_in_transit": shipments_in_transit,
                "shipments_late": shipments_late,
                "disputes_open": disputes_open,
            },
            "sales_by_day": sales_by_day,
            "sales_by_seller": sales_by_seller,
            "recent_orders": recent_orders,
            "recent_disputes": recent_disputes,
        })