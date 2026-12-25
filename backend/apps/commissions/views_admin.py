from datetime import timedelta
from decimal import Decimal

from django.db.models import Sum, Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from .models import CommissionRule, Commission
from .serializers_admin import CommissionRuleSerializer, CommissionSerializer


class AdminCommissionListView(APIView):
    """GET /api/admin/commissions/ (filtres: seller, order, rule, date_from, date_to)."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = Commission.objects.select_related("order", "suborder", "seller", "rule").order_by("-created_at")

        if request.query_params.get("seller"):
            qs = qs.filter(seller_id=request.query_params["seller"])
        if request.query_params.get("order"):
            qs = qs.filter(order__number=request.query_params["order"])
        if request.query_params.get("rule"):
            qs = qs.filter(rule_id=request.query_params["rule"])
        if request.query_params.get("date_from"):
            qs = qs.filter(created_at__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(created_at__lte=request.query_params["date_to"])

        return Response(CommissionSerializer(qs[:500], many=True).data)


class AdminCommissionSummaryView(APIView):
    """GET /api/admin/commissions/summary/ — totaux + top vendeurs + top règles."""
    permission_classes = [IsManager]

    def get(self, request):
        now = timezone.now()
        last_30d = now - timedelta(days=30)

        total = Commission.objects.aggregate(s=Sum("amount"))["s"] or Decimal("0.00")
        total_30d = Commission.objects.filter(created_at__gte=last_30d).aggregate(
            s=Sum("amount")
        )["s"] or Decimal("0.00")

        by_seller = list(
            Commission.objects.filter(seller__isnull=False)
            .values("seller__commercial_name")
            .annotate(total=Sum("amount"), count=Count("id"))
            .order_by("-total")[:10]
        )
        for row in by_seller:
            row["total"] = str(row["total"] or "0")

        top_rules = list(
            Commission.objects.filter(rule__isnull=False)
            .values("rule__name")
            .annotate(total=Sum("amount"), count=Count("id"))
            .order_by("-count")[:10]
        )
        for row in top_rules:
            row["total"] = str(row["total"] or "0")

        return Response({
            "total": str(total),
            "total_last_30d": str(total_30d),
            "by_seller": by_seller,
            "top_rules": top_rules,
        })


class AdminCommissionRuleListCreateView(APIView):
    """GET / POST /api/admin/commission-rules/."""
    permission_classes = [IsManager]

    def get(self, request):
        qs = CommissionRule.objects.select_related("category", "seller").order_by("priority", "-created_at")
        if request.query_params.get("is_active") in ("true", "false"):
            qs = qs.filter(is_active=request.query_params["is_active"] == "true")
        return Response(CommissionRuleSerializer(qs, many=True).data)

    def post(self, request):
        ser = CommissionRuleSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        rule = ser.save()
        return Response(CommissionRuleSerializer(rule).data, status=status.HTTP_201_CREATED)


class AdminCommissionRuleDetailView(APIView):
    """GET / PATCH / DELETE /api/admin/commission-rules/<id>/."""
    permission_classes = [IsManager]

    def get(self, request, pk):
        r = get_object_or_404(CommissionRule, pk=pk)
        return Response(CommissionRuleSerializer(r).data)

    def patch(self, request, pk):
        r = get_object_or_404(CommissionRule, pk=pk)
        ser = CommissionRuleSerializer(r, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(CommissionRuleSerializer(r).data)

    def delete(self, request, pk):
        r = get_object_or_404(CommissionRule, pk=pk)
        r.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ?????????????????????????????????????????????????????????????????????
#  OVERVIEW PAR PERIODE (cahier des charges ? Partie 1)
# ?????????????????????????????????????????????????????????????????????

from datetime import datetime, time as dtime, timedelta
from zoneinfo import ZoneInfo
from decimal import Decimal

from django.db.models.functions import TruncDate
from django.utils.dateparse import parse_date
from apps.orders.models import OrderItem

DJIBOUTI_TZ = ZoneInfo("Africa/Djibouti")
ACTIVE_ORDER_STATUSES = [
    "paiement_verifie",
    "en_preparation",
    "expediee",
    "livree",
]


def _period_bounds(period_key, date_from=None, date_to=None):
    """Retourne (from_dt, to_dt, prev_from, prev_to, label) en TZ Djibouti."""
    now = timezone.now().astimezone(DJIBOUTI_TZ)
    today = now.date()

    def dt_start(d):
        return datetime.combine(d, dtime.min, DJIBOUTI_TZ)

    def dt_end(d):
        return datetime.combine(d, dtime.max, DJIBOUTI_TZ)

    if period_key == "yesterday":
        d = today - timedelta(days=1)
        f, t = dt_start(d), dt_end(d)
        prev = d - timedelta(days=1)
        pf, pt = dt_start(prev), dt_end(prev)
        label = "Hier"
    elif period_key == "week":
        monday = today - timedelta(days=today.weekday())
        f, t = dt_start(monday), dt_end(today)
        pm = monday - timedelta(days=7)
        ps = pm + timedelta(days=6)
        pf, pt = dt_start(pm), dt_end(ps)
        label = "Cette semaine"
    elif period_key == "month":
        first = today.replace(day=1)
        f, t = dt_start(first), dt_end(today)
        prev_last = first - timedelta(days=1)
        prev_first = prev_last.replace(day=1)
        pf, pt = dt_start(prev_first), dt_end(prev_last)
        label = "Ce mois"
    elif period_key == "last_month":
        first_this = today.replace(day=1)
        last_prev = first_this - timedelta(days=1)
        first_prev = last_prev.replace(day=1)
        f, t = dt_start(first_prev), dt_end(last_prev)
        last_prev2 = first_prev - timedelta(days=1)
        first_prev2 = last_prev2.replace(day=1)
        pf, pt = dt_start(first_prev2), dt_end(last_prev2)
        label = "Mois precedent"
    elif period_key == "year":
        first = today.replace(month=1, day=1)
        f, t = dt_start(first), dt_end(today)
        try:
            prev_first = first.replace(year=first.year - 1)
            prev_last = first - timedelta(days=1)
            pf, pt = dt_start(prev_first), dt_end(prev_last)
        except ValueError:
            pf, pt = None, None
        label = "Cette annee"
    elif period_key == "all":
        f = t = pf = pt = None
        label = "Tout"
    elif period_key == "custom":
        d_from = parse_date(date_from) if date_from else today
        d_to = parse_date(date_to) if date_to else today
        if not d_from:
            d_from = today
        if not d_to:
            d_to = today
        if d_from > d_to:
            d_from, d_to = d_to, d_from
        f, t = dt_start(d_from), dt_end(d_to)
        span = (d_to - d_from).days + 1
        prev_to = d_from - timedelta(days=1)
        prev_from = prev_to - timedelta(days=span - 1)
        pf, pt = dt_start(prev_from), dt_end(prev_to)
        label = f"{d_from.strftime('%d/%m/%Y')} - {d_to.strftime('%d/%m/%Y')}"
    else:  # today (defaut)
        f, t = dt_start(today), dt_end(today)
        prev = today - timedelta(days=1)
        pf, pt = dt_start(prev), dt_end(prev)
        label = "Aujourd'hui"

    return f, t, pf, pt, label


def _commission_qs(from_dt, to_dt):
    qs = Commission.objects.filter(order__status__in=ACTIVE_ORDER_STATUSES)
    if from_dt:
        qs = qs.filter(created_at__gte=from_dt)
    if to_dt:
        qs = qs.filter(created_at__lte=to_dt)
    return qs


def _aggregate(comm_qs):
    agg = comm_qs.aggregate(
        revenue=Sum("base_amount"),
        commissions=Sum("amount"),
        orders_count=Count("order_id", distinct=True),
    )
    revenue = agg["revenue"] or Decimal("0.00")
    commissions = agg["commissions"] or Decimal("0.00")
    orders_count = agg["orders_count"] or 0
    seller_revenue = revenue - commissions

    suborder_ids = comm_qs.values_list("suborder_id", flat=True).distinct()
    items_sold = (
        OrderItem.objects.filter(suborder_id__in=suborder_ids)
        .aggregate(q=Sum("quantity"))["q"]
        or 0
    )

    avg_rate = (
        (commissions / revenue * Decimal("100")).quantize(Decimal("0.01"))
        if revenue > 0 else Decimal("0.00")
    )

    return {
        "revenue": str(revenue.quantize(Decimal("0.01"))),
        "commissions": str(commissions.quantize(Decimal("0.01"))),
        "seller_revenue": str(seller_revenue.quantize(Decimal("0.01"))),
        "orders_count": orders_count,
        "items_sold": items_sold,
        "avg_rate": str(avg_rate),
    }


class AdminCommissionOverviewView(APIView):
    """
    GET /api/admin/commissions/overview/?period=today
    Periods : today | yesterday | week | month | last_month | year | all | custom
    Custom exige date_from + date_to (YYYY-MM-DD).
    Renvoie : period, totals, previous_totals, shops, products, series.
    """
    permission_classes = [IsManager]

    def get(self, request):
        period_key = request.query_params.get("period", "today")
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")

        from_dt, to_dt, pf, pt, label = _period_bounds(period_key, date_from, date_to)

        comm_qs = _commission_qs(from_dt, to_dt)
        totals = _aggregate(comm_qs)

        prev_qs = _commission_qs(pf, pt)
        prev_totals = _aggregate(prev_qs)

        suborder_ids = list(comm_qs.values_list("suborder_id", flat=True).distinct())

        # ?? Boutiques / vendeurs ?????????????????????????????????
        shops_raw = (
            comm_qs.values(
                "seller_id",
                "seller__commercial_name",
                "seller__manager_name",
                "seller__city",
            )
            .annotate(
                orders_count=Count("order_id", distinct=True),
                revenue=Sum("base_amount"),
                commission=Sum("amount"),
            )
            .order_by("-revenue")
        )

        items_by_seller = dict(
            OrderItem.objects.filter(suborder_id__in=suborder_ids)
            .values("suborder__seller_id")
            .annotate(qty=Sum("quantity"))
            .values_list("suborder__seller_id", "qty")
        )

        shops = []
        for row in shops_raw:
            revenue = row["revenue"] or Decimal("0.00")
            commission = row["commission"] or Decimal("0.00")
            seller_revenue = revenue - commission
            avg_rate = (
                (commission / revenue * Decimal("100")).quantize(Decimal("0.01"))
                if revenue > 0 else Decimal("0.00")
            )
            shops.append({
                "seller_id": row["seller_id"],
                "shop_name": row["seller__commercial_name"] or "Plateforme",
                "seller_name": row["seller__manager_name"] or "",
                "city": row["seller__city"] or "",
                "orders_count": row["orders_count"],
                "items_sold": int(items_by_seller.get(row["seller_id"], 0) or 0),
                "revenue": str(revenue.quantize(Decimal("0.01"))),
                "commission": str(commission.quantize(Decimal("0.01"))),
                "seller_revenue": str(seller_revenue.quantize(Decimal("0.01"))),
                "avg_rate": str(avg_rate),
            })

        # ?? Produits (allocation commission au prorata line_total/subtotal) ??
        items_qs = (
            OrderItem.objects.filter(suborder_id__in=suborder_ids)
            .select_related("product", "suborder", "suborder__seller")
        )

        products_map = {}
        for item in items_qs:
            sub = item.suborder
            if sub and sub.subtotal and sub.subtotal > 0:
                share = item.line_total / sub.subtotal
            else:
                share = Decimal("0")
            item_commission = (sub.commission_total or Decimal("0.00")) * share if sub else Decimal("0.00")

            key = item.product_id
            if key not in products_map:
                img_url = ""
                try:
                    main_img = (
                        item.product.images.filter(is_main=True).first()
                        or item.product.images.first()
                    )
                    if main_img and main_img.image:
                        img_url = request.build_absolute_uri(main_img.image.url)
                except Exception:
                    pass

                sku = ""
                try:
                    v = item.product.variants.first()
                    if v and v.sku:
                        sku = v.sku
                except Exception:
                    pass

                products_map[key] = {
                    "product_id": key,
                    "name": item.product_name,
                    "slug": getattr(item.product, "slug", "") or "",
                    "sku": sku,
                    "image": img_url,
                    "seller_id": sub.seller_id if sub else None,
                    "shop_name": (
                        sub.seller.commercial_name if sub and sub.seller else "Plateforme"
                    ),
                    "quantity_sold": 0,
                    "revenue": Decimal("0.00"),
                    "commission": Decimal("0.00"),
                }
            products_map[key]["quantity_sold"] += item.quantity
            products_map[key]["revenue"] += item.line_total
            products_map[key]["commission"] += item_commission

        products = []
        for p in sorted(products_map.values(), key=lambda x: x["revenue"], reverse=True):
            rev = p["revenue"]
            comm = p["commission"]
            seller_rev = rev - comm
            avg_rate = (
                (comm / rev * Decimal("100")).quantize(Decimal("0.01"))
                if rev > 0 else Decimal("0.00")
            )
            products.append({
                "product_id": p["product_id"],
                "name": p["name"],
                "slug": p["slug"],
                "sku": p["sku"],
                "image": p["image"],
                "seller_id": p["seller_id"],
                "shop_name": p["shop_name"],
                "quantity_sold": p["quantity_sold"],
                "revenue": str(rev.quantize(Decimal("0.01"))),
                "commission": str(comm.quantize(Decimal("0.01"))),
                "seller_revenue": str(seller_rev.quantize(Decimal("0.01"))),
                "avg_rate": str(avg_rate),
            })

        # ?? Serie quotidienne ????????????????????????????????????
        series_raw = (
            comm_qs.annotate(day=TruncDate("created_at", tzinfo=DJIBOUTI_TZ))
            .values("day")
            .annotate(revenue=Sum("base_amount"), commissions=Sum("amount"))
            .order_by("day")
        )
        series = [
            {
                "date": row["day"].isoformat() if row["day"] else None,
                "revenue": str((row["revenue"] or Decimal("0.00")).quantize(Decimal("0.01"))),
                "commissions": str((row["commissions"] or Decimal("0.00")).quantize(Decimal("0.01"))),
            }
            for row in series_raw
        ]

        return Response({
            "period": {
                "key": period_key,
                "label": label,
                "from": from_dt.isoformat() if from_dt else None,
                "to": to_dt.isoformat() if to_dt else None,
                "timezone": "Africa/Djibouti",
            },
            "totals": totals,
            "previous_totals": prev_totals,
            "shops": shops,
            "products": products,
            "series": series,
        })


# ?????????????????????????????????????????????????????????????????????
#  L2 ? Fiche vendeur detaillee (cahier des charges ? Partie 1 ?6)
# ?????????????????????????????????????????????????????????????????????

def _build_products_for_suborders(suborder_ids, request):
    """Construit la ventilation produits a partir d'une liste de suborder_ids.
    Allocation de la commission au prorata line_total/subtotal.
    """
    items_qs = (
        OrderItem.objects.filter(suborder_id__in=suborder_ids)
        .select_related("product", "suborder", "suborder__seller")
    )
    products_map = {}
    for item in items_qs:
        sub = item.suborder
        if sub and sub.subtotal and sub.subtotal > 0:
            share = item.line_total / sub.subtotal
        else:
            share = Decimal("0")
        item_commission = (
            (sub.commission_total or Decimal("0.00")) * share
            if sub else Decimal("0.00")
        )

        key = item.product_id
        if key not in products_map:
            img_url = ""
            try:
                main_img = (
                    item.product.images.filter(is_main=True).first()
                    or item.product.images.first()
                )
                if main_img and main_img.image:
                    img_url = request.build_absolute_uri(main_img.image.url)
            except Exception:
                pass

            sku = ""
            try:
                v = item.product.variants.first()
                if v and v.sku:
                    sku = v.sku
            except Exception:
                pass

            products_map[key] = {
                "product_id": key,
                "name": item.product_name,
                "slug": getattr(item.product, "slug", "") or "",
                "sku": sku,
                "image": img_url,
                "seller_id": sub.seller_id if sub else None,
                "shop_name": (
                    sub.seller.commercial_name if sub and sub.seller else "Plateforme"
                ),
                "quantity_sold": 0,
                "revenue": Decimal("0.00"),
                "commission": Decimal("0.00"),
            }
        products_map[key]["quantity_sold"] += item.quantity
        products_map[key]["revenue"] += item.line_total
        products_map[key]["commission"] += item_commission

    products = []
    for p in sorted(products_map.values(), key=lambda x: x["revenue"], reverse=True):
        rev = p["revenue"]
        comm = p["commission"]
        seller_rev = rev - comm
        avg_rate = (
            (comm / rev * Decimal("100")).quantize(Decimal("0.01"))
            if rev > 0 else Decimal("0.00")
        )
        products.append({
            "product_id": p["product_id"],
            "name": p["name"],
            "slug": p["slug"],
            "sku": p["sku"],
            "image": p["image"],
            "seller_id": p["seller_id"],
            "shop_name": p["shop_name"],
            "quantity_sold": p["quantity_sold"],
            "revenue": str(rev.quantize(Decimal("0.01"))),
            "commission": str(comm.quantize(Decimal("0.01"))),
            "seller_revenue": str(seller_rev.quantize(Decimal("0.01"))),
            "avg_rate": str(avg_rate),
        })
    return products


class AdminSellerCommissionDetailView(APIView):
    """
    GET /api/admin/commissions/seller/<id>/?period=today
    Fiche detaillee d'un vendeur : infos + balance temps reel + agregats periode
    + produits + serie quotidienne + 50 dernieres commissions.
    """
    permission_classes = [IsManager]

    def get(self, request, seller_id):
        from apps.sellers.models import SellerProfile
        from apps.payouts.models import SellerBalance

        seller = get_object_or_404(SellerProfile, pk=seller_id)
        period_key = request.query_params.get("period", "today")
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")

        from_dt, to_dt, pf, pt, label = _period_bounds(period_key, date_from, date_to)

        comm_qs = _commission_qs(from_dt, to_dt).filter(seller=seller)
        totals = _aggregate(comm_qs)
        prev_totals = _aggregate(_commission_qs(pf, pt).filter(seller=seller))

        suborder_ids = list(comm_qs.values_list("suborder_id", flat=True).distinct())
        products = _build_products_for_suborders(suborder_ids, request)

        # Serie quotidienne
        series_raw = (
            comm_qs.annotate(day=TruncDate("created_at", tzinfo=DJIBOUTI_TZ))
            .values("day")
            .annotate(revenue=Sum("base_amount"), commissions=Sum("amount"))
            .order_by("day")
        )
        series = [
            {
                "date": row["day"].isoformat() if row["day"] else None,
                "revenue": str((row["revenue"] or Decimal("0.00")).quantize(Decimal("0.01"))),
                "commissions": str((row["commissions"] or Decimal("0.00")).quantize(Decimal("0.01"))),
            }
            for row in series_raw
        ]

        # 50 dernieres commissions
        commissions_list = (
            comm_qs.select_related("order", "suborder")
            .order_by("-created_at")[:50]
        )
        commissions_data = [
            {
                "id": c.id,
                "order_number": c.order.number if c.order_id else None,
                "suborder_number": c.suborder.number if c.suborder_id else None,
                "base_amount": str(c.base_amount),
                "rate_applied": str(c.rate_applied),
                "amount": str(c.amount),
                "created_at": c.created_at.isoformat() if c.created_at else None,
                "note": c.note or "",
            }
            for c in commissions_list
        ]

        # Balance temps reel
        try:
            bal = SellerBalance.objects.get(seller=seller)
            balance_data = {
                "pending": str(bal.pending_amount),
                "available": str(bal.available_amount),
                "total_earned": str(bal.total_earned),
                "total_paid_out": str(bal.total_paid_out),
            }
        except SellerBalance.DoesNotExist:
            balance_data = {
                "pending": "0.00",
                "available": "0.00",
                "total_earned": "0.00",
                "total_paid_out": "0.00",
            }

        return Response({
            "seller": {
                "id": seller.id,
                "commercial_name": seller.commercial_name,
                "manager_name": seller.manager_name,
                "email": seller.email,
                "city": seller.city,
                "status": seller.status,
            },
            "balance": balance_data,
            "period": {
                "key": period_key,
                "label": label,
                "from": from_dt.isoformat() if from_dt else None,
                "to": to_dt.isoformat() if to_dt else None,
                "timezone": "Africa/Djibouti",
            },
            "totals": totals,
            "previous_totals": prev_totals,
            "products": products,
            "series": series,
            "commissions": commissions_data,
        })
