from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.http import FileResponse
from decimal import Decimal, ROUND_HALF_UP
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo
import logging, math

from django.conf import settings
from django.db import transaction, IntegrityError
from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.commissions.models import (
    DailyCommissionStatement,
    DailyCommissionLine,
    CommissionItemClaim,
)

logger = logging.getLogger(__name__)
DJ_TZ = ZoneInfo("Africa/Djibouti")


def D(v):
    try:
        return Decimal(str(v if v is not None else 0))
    except Exception:
        return Decimal("0")


def r2(v):
    return D(v).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def now_dj():
    return timezone.now().astimezone(DJ_TZ)


def today_dj():
    return now_dj().date()


def to_dj(dt):
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc if settings.USE_TZ else DJ_TZ)
    return dt.astimezone(DJ_TZ)


def day_bounds(d):
    start = datetime.combine(d, time.min, tzinfo=DJ_TZ)
    end = start + timedelta(days=1)
    return start, end


def is_admin_user(user):
    role = str(getattr(user, "role", "") or "").lower()
    return bool(getattr(user, "is_staff", False)) or role in ("admin", "manager", "super_admin")


def fk_field(model, target_names):
    if isinstance(target_names, str):
        target_names = [target_names]
    for f in model._meta.fields:
        if f.is_relation and getattr(f.related_model, "__name__", "") in target_names:
            return f.name
    return None


def first_attr(obj, names, default=None):
    for n in names:
        if hasattr(obj, n):
            v = getattr(obj, n)
            if v not in (None, ""):
                return v
    return default


def seller_for_user(user):
    from apps.sellers.models import SellerProfile
    if not user:
        return None
    f = fk_field(SellerProfile, ["User"])
    return SellerProfile.objects.filter(**{f: user}).first() if f else None


def store_for_seller(seller):
    from apps.stores.models import SellerStore
    if not seller:
        return None
    f = fk_field(SellerStore, ["SellerProfile"])
    if f:
        st = SellerStore.objects.filter(**{f: seller}).first()
        if st:
            return st
    name = (getattr(seller, "commercial_name", "") or "").strip().lower().replace(" ", "-")
    return SellerStore.objects.filter(slug=name).first()


def seller_display(seller):
    store = store_for_seller(seller)
    user = getattr(seller, "user", None) if seller else None
    manager = ""
    if user:
        if hasattr(user, "get_full_name"):
            manager = user.get_full_name() or ""
        manager = manager or getattr(user, "email", "") or getattr(user, "username", "")
    manager = manager or getattr(seller, "manager_name", "") or getattr(seller, "commercial_name", "") or "Vendeur"
    logo = ""
    for obj in (store, seller):
        img = getattr(obj, "logo", None) if obj else None
        if img and not logo:
            try:
                logo = img.url
            except Exception:
                pass
    return {
        "seller_id": seller.id if seller else None,
        "commercial_name": getattr(seller, "commercial_name", "") if seller else "Boutique",
        "manager_name": manager,
        "email": getattr(user, "email", "") if user else "",
        "store_name": getattr(store, "name", None) or getattr(store, "shop_name", None) or (getattr(seller, "commercial_name", "") if seller else "Boutique"),
        "store_slug": getattr(store, "slug", "") if store else "",
        "logo": logo,
    }


def rate_for(seller):
    from apps.commissions.models import CommissionRule
    rules = list(CommissionRule.objects.all())
    if not rules:
        try:
            from apps.analytics.models import FinanceSettings
            fs = FinanceSettings.objects.first()
            if fs:
                val = first_attr(fs, ["default_commission_rate", "commission_rate", "commission_percent"])
                if val is not None:
                    return D(val)
        except Exception:
            pass
        return Decimal("0")
    chosen = None
    for r in rules:
        if getattr(r, "is_active", None) is False:
            continue
        for fn in ("seller", "seller_profile"):
            v = getattr(r, fn, None)
            if v is not None and seller and getattr(v, "id", None) == seller.id:
                chosen = r
                break
        if chosen:
            break
        if getattr(r, "is_default", False):
            chosen = r
            break
    chosen = chosen or rules[0]
    for a in ("rate", "percentage", "commission_rate", "value"):
        v = getattr(chosen, a, None)
        if v is not None:
            return D(v)
    return Decimal("0")


def get_payment_verified_dt(order):
    try:
        from apps.payments.models import PaymentProof
        p_order = fk_field(PaymentProof, ["Order"])
        p_pay = fk_field(PaymentProof, ["Payment"])
        pay_order = None
        if p_pay:
            try:
                from apps.payments.models import Payment
                pay_order = fk_field(Payment, ["Order"])
            except Exception:
                pay_order = None
        qs = PaymentProof.objects.all()
        if p_order:
            qs = qs.filter(**{p_order: order})
        elif p_pay and pay_order:
            qs = qs.filter(**{f"{p_pay}__{pay_order}": order})
        else:
            qs = qs.none()
        for p in qs:
            st = str(getattr(p, "status", "") or "").lower()
            if st in ("accepte", "accepted", "valide", "verified", "approved"):
                dt = first_attr(p, ["reviewed_at", "verified_at", "accepted_at", "updated_at", "created_at"])
                if dt:
                    return to_dj(dt)
        for p in qs:
            dt = first_attr(p, ["reviewed_at", "verified_at", "accepted_at"])
            if dt:
                return to_dj(dt)
    except Exception:
        pass

    try:
        from apps.payments.models import Payment
        p_order = fk_field(Payment, ["Order"])
        if p_order:
            for p in Payment.objects.filter(**{p_order: order}):
                st = str(getattr(p, "status", "") or "").lower()
                if st in ("paid", "paye", "verifie", "paiement_verifie", "accepte", "completed", "success"):
                    dt = first_attr(p, ["verified_at", "paid_at", "confirmed_at", "updated_at", "created_at"])
                    if dt:
                        return to_dj(dt)
    except Exception:
        pass

    try:
        from apps.orders.models import OrderStatusHistory
        h_order = fk_field(OrderStatusHistory, ["Order"])
        if h_order:
            for h in OrderStatusHistory.objects.filter(**{h_order: order}).order_by("id"):
                st = str(getattr(h, "status", "") or getattr(h, "new_status", "") or "").lower()
                if "paiement_verifie" in st or st in ("paid", "paye", "payment_verified"):
                    dt = first_attr(h, ["created_at", "changed_at", "timestamp", "date"])
                    if dt:
                        return to_dj(dt)
    except Exception:
        pass

    dt = first_attr(order, ["payment_verified_at", "paiement_verifie_at", "paid_at", "verified_at"])
    if dt:
        return to_dj(dt)

    st = str(getattr(order, "status", "") or "").lower()
    if st in ("paiement_verifie", "en_preparation", "expediee", "livree"):
        dt = first_attr(order, ["updated_at", "created_at"])
        if dt:
            return to_dj(dt)
    return None


def item_statuses(order, sub):
    ost = str(getattr(order, "status", "") or "").lower()
    sst = str(getattr(sub, "status", "") or "").lower()
    return ost, sst


def is_cancelled_or_refunded(order, sub):
    ost, sst = item_statuses(order, sub)
    return ost in ("annulee", "annulee_paiement", "remboursee", "cancelled", "refunded") or sst in ("annulee", "remboursee", "cancelled", "refunded")


def get_size_color(item, product):
    size = ""
    color = ""
    variant_fk = fk_field(item.__class__, ["ProductVariant", "Variant"])
    if variant_fk:
        var = getattr(item, variant_fk, None)
        if var:
            sz = getattr(var, "size", None)
            cl = getattr(var, "color", None)
            size = getattr(sz, "name", str(sz)) if sz else ""
            color = getattr(cl, "name", str(cl)) if cl else ""
    size = size or str(getattr(item, "size_name", "") or getattr(item, "selected_size", "") or "")
    color = color or str(getattr(item, "color_name", "") or getattr(item, "selected_color", "") or "")
    return size.strip(), color.strip()


def get_sub_order(item):
    from apps.orders.models import SubOrder
    f = fk_field(item.__class__, ["SubOrder"])
    return getattr(item, f, None) if f else None


def get_order_for_item(item, sub):
    f_item_ord = fk_field(item.__class__, ["Order"])
    if f_item_ord:
        o = getattr(item, f_item_ord, None)
        if o:
            return o
    if sub:
        f_sub_ord = fk_field(sub.__class__, ["Order"])
        if f_sub_ord:
            return getattr(sub, f_sub_ord, None)
    return None


def compute_item_commission(item, order, sub, seller):
    qty = int(getattr(item, "quantity", 1) or 1)
    unit = D(getattr(item, "unit_price", 0) or 0)
    product = None
    prod_fk = fk_field(item.__class__, ["Product"])
    if prod_fk:
        product = getattr(item, prod_fk, None)
    if unit <= 0 and product:
        unit = D(getattr(product, "promo_price", None) or getattr(product, "base_price", 0) or 0)
    line_total = D(getattr(item, "line_total", 0) or 0)
    if line_total <= 0:
        line_total = r2(unit * Decimal(qty))

    comm_amount = None
    comm_rate = None

    try:
        from apps.commissions.models import Commission
        c_item_fk = fk_field(Commission, ["OrderItem"])
        c_sub_fk = fk_field(Commission, ["SubOrder"])
        c_ord_fk = fk_field(Commission, ["Order"])
        amt_fields = [a for a in ("amount", "commission_amount", "montant", "value") if hasattr(Commission, a)]
        rate_fields = [a for a in ("rate", "percentage", "commission_rate") if hasattr(Commission, a)]

        def extract(c):
            amt = None
            for af in amt_fields:
                v = getattr(c, af, None)
                if v is not None:
                    amt = D(v)
                    break
            rt = None
            for rf in rate_fields:
                v = getattr(c, rf, None)
                if v is not None:
                    rt = D(v)
                    break
            return amt, rt

        if c_item_fk:
            c = Commission.objects.filter(**{c_item_fk: item}).first()
            if c:
                amt, rt = extract(c)
                if amt is not None:
                    comm_amount = amt
                if rt is not None:
                    comm_rate = rt
        if comm_amount is None and sub:
            if c_sub_fk:
                c = Commission.objects.filter(**{c_sub_fk: sub}).first()
                if c:
                    amt, rt = extract(c)
                    if amt is not None:
                        # repartir proportionnellement si plusieurs items
                        sub_items = sub.order_items.all() if hasattr(sub, "order_items") else []
                        total_line = sum((D(getattr(x, "line_total", 0) or 0) for x in sub_items), Decimal("0")) if sub_items else line_total
                        if total_line > 0 and len(sub_items) > 1:
                            comm_amount = r2(amt * (line_total / total_line))
                        else:
                            comm_amount = amt
                    if rt is not None:
                        comm_rate = rt
            if comm_amount is None and c_ord_fk and order:
                c = Commission.objects.filter(**{c_ord_fk: order}).first()
                if c:
                    amt, rt = extract(c)
                    if amt is not None:
                        comm_amount = r2(amt)
                    if rt is not None:
                        comm_rate = rt
    except Exception:
        pass

    if comm_amount is None and sub:
        sub_comm = getattr(sub, "commission_total", None)
        if sub_comm is not None and D(sub_comm) > 0:
            # allouer proportionnellement sur les items du sub si possible
            try:
                sub_items = list(sub.order_items.all()) if hasattr(sub, "order_items") else []
            except Exception:
                sub_items = []
            if len(sub_items) > 1:
                total_line = sum((D(getattr(x, "line_total", 0) or 0) for x in sub_items), Decimal("0"))
                if total_line > 0:
                    comm_amount = r2(D(sub_comm) * (line_total / total_line))
                else:
                    comm_amount = r2(D(sub_comm) / Decimal(len(sub_items)))
            else:
                comm_amount = r2(D(sub_comm))

    if comm_rate is None:
        comm_rate = rate_for(seller)
    if comm_amount is None:
        comm_amount = r2(line_total * comm_rate / Decimal("100"))
    else:
        if comm_rate == 0 and line_total > 0:
            comm_rate = r2(comm_amount * Decimal("100") / line_total)

    prod_name = getattr(product, "name", "") if product else (getattr(item, "product_name", "") or "Produit")
    size_name, color_name = get_size_color(item, product)
    order_num = str(getattr(order, "number", "") or getattr(order, "order_number", "") or (f"CMD-{order.id}" if order else f"ITEM-{item.id}"))

    return {
        "order_item_id": item.id,
        "order_number": order_num,
        "product_name": prod_name,
        "size_name": size_name,
        "color_name": color_name,
        "quantity": qty,
        "unit_price": float(r2(unit)),
        "line_total": float(r2(line_total)),
        "commission_rate": float(r2(comm_rate)),
        "commission_amount": float(r2(comm_amount)),
    }


def build_preview(seller, target_date):
    today = today_dj()
    statements_today = list(
        DailyCommissionStatement.objects.filter(seller=seller, date=target_date).order_by("-created_at")
    )

    # cutoff
    _, end_of_day = day_bounds(target_date)
    cutoff = now_dj() if target_date == today else end_of_day

    claimed_ids = set(CommissionItemClaim.objects.values_list("order_item_id", flat=True))
    adjusted_line_ids = set(
        DailyCommissionLine.objects.filter(statement__seller=seller, adjusts_line__isnull=False)
        .values_list("adjusts_line_id", flat=True)
    )

    from apps.orders.models import OrderItem
    lines = []
    for item in OrderItem.objects.all().order_by("id"):
        if item.id in claimed_ids:
            continue
        sub = get_sub_order(item)
        order = get_order_for_item(item, sub)
        if not order:
            continue
        ost, sst = item_statuses(order, sub)
        # statuts non payés exclus
        if ost in ("en_attente_paiement", "preuve_envoyee", "brouillon", "pending", "cancelled") or sst in ("en_attente", "pending", "cancelled"):
            continue
        if is_cancelled_or_refunded(order, sub):
            continue
        vdt = get_payment_verified_dt(order)
        if not vdt:
            continue
        if vdt > cutoff:
            continue
        # verifier que l'item appartient bien a ce vendeur
        rseller = None
        sub_seller_fk = fk_field(sub.__class__, ["SellerProfile", "User"]) if sub else None
        if sub and sub_seller_fk:
            cand = getattr(sub, sub_seller_fk, None)
            if cand is not None:
                rseller = cand if getattr(getattr(cand, "_meta", None), "model_name", "") == "sellerprofile" else seller_for_user(cand)
        if not rseller:
            prod = None
            pfk = fk_field(item.__class__, ["Product"])
            if pfk:
                prod = getattr(item, pfk, None)
            if prod:
                ps = getattr(prod, "seller", None)
                if ps is not None:
                    rseller = ps if getattr(getattr(ps, "_meta", None), "model_name", "") == "sellerprofile" else seller_for_user(ps)
        if not rseller or rseller.id != seller.id:
            continue

        orig_date = vdt.date()
        ltype = "vente" if orig_date == target_date else "report"
        info = compute_item_commission(item, order, sub, seller)
        info.update({
            "line_type": ltype,
            "original_date": orig_date.isoformat(),
            "adjusts_line_id": None,
        })
        lines.append(info)

    # Ajustements : annulations/remboursements apres envoi
    prev_lines = DailyCommissionLine.objects.filter(
        statement__seller=seller,
        statement__status__in=["envoye", "valide", "paye"],
        line_type__in=["vente", "report"],
        order_item__isnull=False,
    ).exclude(id__in=adjusted_line_ids).order_by("id")

    for pl in prev_lines:
        oi = pl.order_item
        if not oi:
            continue
        sub = get_sub_order(oi)
        order = get_order_for_item(oi, sub)
        if not order:
            continue
        if is_cancelled_or_refunded(order, sub):
            lines.append({
                "order_item_id": oi.id,
                "order_number": pl.order_number,
                "product_name": pl.product_name,
                "size_name": pl.size_name,
                "color_name": pl.color_name,
                "quantity": -abs(pl.quantity),
                "unit_price": float(r2(pl.unit_price)),
                "line_total": float(-r2(pl.line_total)),
                "commission_rate": float(r2(pl.commission_rate)),
                "commission_amount": float(-r2(pl.commission_amount)),
                "line_type": "ajustement",
                "original_date": (pl.original_date or pl.statement.date).isoformat(),
                "adjusts_line_id": pl.id,
            })

    # tri : ventes/reports d'abord, ajustements ensuite
    lines.sort(key=lambda x: (0 if x["line_type"] != "ajustement" else 1, x["original_date"] or "", x["order_item_id"]))

    sales_total = sum((D(l["line_total"]) for l in lines), Decimal("0"))
    comm_total = sum((D(l["commission_amount"]) for l in lines), Decimal("0"))
    items_count = sum((int(l["quantity"]) for l in lines if l["line_type"] in ("vente", "report")), 0)
    can_send = len(lines) > 0 and comm_total > Decimal("0")

    return {
        "date": target_date.isoformat(),
        "is_today": target_date == today,
        "can_send": can_send,
        "items_count": items_count,
        "sales_total": float(r2(sales_total)),
        "commission_total": float(r2(comm_total)),
        "lines": lines,
        "statements_for_date": [serialize_statement(s, detail=True) for s in statements_today],
    }


def serialize_lines(lines):
    out = []
    for l in lines:
        out.append({
            "id": l.id,
            "order_item_id": l.order_item_id or l.order_item_ref,
            "order_number": l.order_number,
            "product_name": l.product_name,
            "size_name": l.size_name,
            "color_name": l.color_name,
            "quantity": l.quantity,
            "unit_price": float(r2(l.unit_price)),
            "line_total": float(r2(l.line_total)),
            "commission_rate": float(r2(l.commission_rate)),
            "commission_amount": float(r2(l.commission_amount)),
            "line_type": l.line_type,
            "line_type_display": l.get_line_type_display() if hasattr(l, "get_line_type_display") else l.line_type,
            "original_date": l.original_date.isoformat() if l.original_date else (l.statement.date.isoformat() if l.statement_id else None),
        })
    return out


def serialize_statement(stmt, detail=False):
    info = seller_display(stmt.seller)
    data = {
        "id": stmt.id,
        "seller_id": stmt.seller_id,
        "commercial_name": info["commercial_name"],
        "manager_name": info["manager_name"],
        "store_name": info["store_name"],
        "store_slug": info["store_slug"],
        "logo": info["logo"],
        "date": stmt.date.isoformat(),
        "items_count": stmt.items_count,
        "sales_total": float(r2(stmt.sales_total)),
        "commission_total": float(r2(stmt.commission_total)),
        "status": stmt.status,
        "status_display": stmt.get_status_display() if hasattr(stmt, "get_status_display") else stmt.status,
        "submitted_at": stmt.submitted_at.isoformat() if stmt.submitted_at else None,
        "validated_at": stmt.validated_at.isoformat() if stmt.validated_at else None,
        "validated_by": getattr(stmt.validated_by, "email", "") if stmt.validated_by else "",
        "paid_at": stmt.paid_at.isoformat() if stmt.paid_at else None,
        "paid_by": getattr(stmt.paid_by, "email", "") if stmt.paid_by else "",
        "payment_reference": stmt.payment_reference,
        "refused_at": stmt.refused_at.isoformat() if stmt.refused_at else None,
        "refused_by": getattr(stmt.refused_by, "email", "") if stmt.refused_by else "",
        "refusal_reason": stmt.refusal_reason,
        "has_file": bool(stmt.proof_file),
        "file_url": f"/api/commissions/statements/{stmt.id}/file/" if stmt.proof_file else None,
        "can_validate": stmt.status == "envoye",
        "can_refuse": stmt.status == "envoye",
        "can_mark_paid": stmt.status == "valide",
    }
    if detail:
        data["lines"] = serialize_lines(stmt.lines.all())
    return data


def notify_user(user, title, message):
    if not user:
        return
    try:
        from apps.notifications.models import Notification
        n = Notification()
        user_fk = fk_field(Notification, ["User", "recipient"])
        if user_fk:
            setattr(n, user_fk, user)
        if hasattr(Notification, "title"): n.title = title
        if hasattr(Notification, "message"): n.message = message
        if hasattr(Notification, "body"): n.body = message
        if hasattr(Notification, "content"): n.content = message
        if hasattr(Notification, "notification_type"): n.notification_type = "commission_statement"
        elif hasattr(Notification, "type"): n.type = "commission_statement"
        if hasattr(Notification, "is_read"): n.is_read = False
        n.save()
    except Exception as e:
        logger.warning("notify_user failed: %s", e)


def notify_admins(title, message):
    try:
        from django.contrib.auth import get_user_model
        U = get_user_model()
        q = Q(is_staff=True)
        if any(f.name == "role" for f in U._meta.fields):
            q |= Q(role__in=["admin", "manager", "super_admin"])
        for u in U.objects.filter(q).distinct():
            notify_user(u, title, message)
    except Exception as e:
        logger.warning("notify_admins failed: %s", e)


def create_statement(seller, target_date, order_item_ids=None, user=None, proof_file=None):
    if target_date > today_dj():
        raise ValueError("La date ne peut pas être dans le futur.")

    preview = build_preview(seller, target_date)
    all_lines = preview["lines"]

    if order_item_ids is not None:
        wanted = set(int(x) for x in order_item_ids)
        lines = [l for l in all_lines if l.get("order_item_id") in wanted]
        if len(lines) < len(wanted):
            missing = wanted - {l.get("order_item_id") for l in lines}
            raise ValueError(f"Articles indisponibles ou déjà réglés : {sorted(missing)}")
        if not lines:
            raise ValueError("Aucun article sélectionné n'est éligible.")
    else:
        lines = all_lines

    if not lines:
        raise ValueError("Aucune commission positive à envoyer pour cette date.")

    comm_total = Decimal("0")
    sales_total = Decimal("0")
    items_count = 0
    for l in lines:
        comm_total += D(l.get("commission_amount") or 0)
        sales_total += D(l.get("line_total") or 0)
        if l.get("line_type") in ("vente", "report"):
            items_count += int(l.get("quantity") or 0)
    if comm_total <= Decimal("0"):
        raise ValueError("Total commission nul ou négatif.")

    from django.conf import settings as _dj_settings
    proof_required = getattr(_dj_settings, "COMMISSION_PROOF_REQUIRED", True)
    if proof_required and not proof_file:
        raise ValueError("La preuve de paiement est obligatoire pour envoyer le récapitulatif.")

    try:
        with transaction.atomic():
            stmt = DailyCommissionStatement.objects.create(
                seller=seller,
                store=store_for_seller(seller),
                date=target_date,
                items_count=items_count,
                sales_total=r2(sales_total),
                commission_total=r2(comm_total),
                status=DailyCommissionStatement.Status.ENVOYE,
                proof_file=proof_file,
            )
            for l in lines:
                dl = DailyCommissionLine(
                    statement=stmt,
                    order_item_id=l.get("order_item_id") if l["line_type"] != "ajustement" else None,
                    order_item_ref=l.get("order_item_id"),
                    order_number=l.get("order_number") or "",
                    product_name=l.get("product_name") or "",
                    size_name=l.get("size_name") or "",
                    color_name=l.get("color_name") or "",
                    quantity=int(l.get("quantity") or 0),
                    unit_price=r2(l.get("unit_price") or 0),
                    line_total=r2(l.get("line_total") or 0),
                    commission_rate=r2(l.get("commission_rate") or 0),
                    commission_amount=r2(l.get("commission_amount") or 0),
                    line_type=l["line_type"],
                    original_date=date.fromisoformat(l["original_date"]) if l.get("original_date") else target_date,
                    adjusts_line_id=l.get("adjusts_line_id"),
                )
                dl.save()
                if l["line_type"] in ("vente", "report") and l.get("order_item_id"):
                    CommissionItemClaim.objects.create(
                        order_item_id=l["order_item_id"],
                        statement=stmt,
                        line_type=l["line_type"],
                    )
    except IntegrityError:
        raise ValueError("Un article a déjà été inclus dans un autre récapitulatif (double envoi bloqué).")

    notify_admins(
        "Nouveau récapitulatif de commission",
        f"{seller.commercial_name} a envoyé son récapitulatif du {target_date.strftime('%d/%m/%Y')} — {r2(comm_total)} FDJ."
    )
    logger.info("Statement %s created by %s for seller %s date %s", stmt.id, user, seller.id, target_date)
    return stmt


class SellerDailyPreviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        seller = seller_for_user(request.user)
        if not seller:
            return Response({"detail": "Profil vendeur introuvable."}, status=403)
        date_str = request.query_params.get("date")
        if date_str:
            try:
                target = date.fromisoformat(date_str)
            except ValueError:
                return Response({"detail": "Date invalide (format AAAA-MM-JJ)."}, status=400)
        else:
            target = today_dj()
        if target > today_dj():
            return Response({"detail": "Date future interdite."}, status=400)
        return Response(build_preview(seller, target))


class SellerStatementListCreateView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        seller = seller_for_user(request.user)
        if not seller:
            return Response({"detail": "Profil vendeur introuvable."}, status=403)
        qs = DailyCommissionStatement.objects.filter(seller=seller).order_by("-date", "-created_at")[:100]
        return Response({"results": [serialize_statement(s, detail=True) for s in qs]})

    def post(self, request):
        seller = seller_for_user(request.user)
        if not seller:
            return Response({"detail": "Profil vendeur introuvable."}, status=403)
        date_str = request.data.get("date")
        if not date_str:
            return Response({"detail": "La date est obligatoire."}, status=400)
        try:
            target = date.fromisoformat(str(date_str)[:10])
        except ValueError:
            return Response({"detail": "Date invalide."}, status=400)
        order_item_ids = None
        raw_ids = request.data.get("order_item_ids")
        if raw_ids not in (None, ""):
            import json as _json
            try:
                if isinstance(raw_ids, str):
                    parsed = _json.loads(raw_ids)
                    order_item_ids = [int(x) for x in parsed] if isinstance(parsed, list) else [int(raw_ids)]
                elif isinstance(raw_ids, list):
                    order_item_ids = [int(x) for x in raw_ids]
                elif isinstance(raw_ids, (int, float)):
                    order_item_ids = [int(raw_ids)]
            except Exception:
                return Response({"detail": "Format order_item_ids invalide."}, status=400)

        proof_file = request.FILES.get("proof_file")
        try:
            stmt = create_statement(seller, target, order_item_ids, request.user, proof_file)
        except ValueError as e:
            return Response({"detail": str(e)}, status=400)
        return Response(serialize_statement(stmt, detail=True), status=201)


class AdminStatementListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not is_admin_user(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        from apps.sellers.models import SellerProfile

        qp = request.query_params
        period = (qp.get("period") or "all").lower()
        date_from = qp.get("date_from")
        date_to = qp.get("date_to")
        seller_id = qp.get("seller") or qp.get("seller_id")
        status_q = (qp.get("status") or "").lower()
        try:
            page = max(1, int(qp.get("page") or 1))
            page_size = min(100, max(5, int(qp.get("page_size") or 15)))
        except ValueError:
            page, page_size = 1, 15

        today = today_dj()
        base = DailyCommissionStatement.objects.all()
        if seller_id:
            base = base.filter(seller_id=seller_id)

        # period filter for list and paid card
        period_base = base
        if date_from:
            period_base = period_base.filter(date__gte=date_from)
        if date_to:
            period_base = period_base.filter(date__lte=date_to)
        if not date_from and not date_to:
            if period == "today":
                period_base = period_base.filter(date=today)
            elif period == "week":
                period_base = period_base.filter(date__gte=today - timedelta(days=6))
            elif period == "month":
                period_base = period_base.filter(date__year=today.year, date__month=today.month)

        qs = period_base
        if status_q:
            qs = qs.filter(status=status_q)
        qs = qs.select_related("seller", "store").order_by("-date", "-created_at")

        total_count = qs.count()
        total_pages = max(1, math.ceil(total_count / page_size))
        offset = (page - 1) * page_size
        items = qs[offset: offset + page_size]

        # cards
        to_validate_qs = base.filter(status="envoye")
        validated_unpaid_qs = base.filter(status="valide")
        paid_period_qs = period_base.filter(status="paye")

        summary = {
            "to_validate": {
                "count": to_validate_qs.count(),
                "amount": float(r2(to_validate_qs.aggregate(s=Sum("commission_total"))["s"] or 0)),
            },
            "validated_unpaid": {
                "count": validated_unpaid_qs.count(),
                "amount": float(r2(validated_unpaid_qs.aggregate(s=Sum("commission_total"))["s"] or 0)),
            },
            "paid_period": {
                "count": paid_period_qs.count(),
                "amount": float(r2(paid_period_qs.aggregate(s=Sum("commission_total"))["s"] or 0)),
            },
        }

        sellers = []
        for sp in SellerProfile.objects.all().order_by("commercial_name"):
            d = seller_display(sp)
            sellers.append({
                "seller_id": sp.id,
                "commercial_name": d["commercial_name"],
                "manager_name": d["manager_name"],
            })

        return Response({
            "results": [serialize_statement(s) for s in items],
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total_count": total_count,
                "total_pages": total_pages,
            },
            "summary": summary,
            "sellers": sellers,
        })


class AdminStatementDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        if not is_admin_user(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        stmt = get_object_or_404(DailyCommissionStatement, pk=pk)
        return Response(serialize_statement(stmt, detail=True))


class AdminStatementValidateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin_user(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        stmt = get_object_or_404(DailyCommissionStatement, pk=pk)
        if stmt.status != "envoye":
            return Response({"detail": "Transition interdite : seul un récapitulatif envoyé peut être validé."}, status=400)
        stmt.status = "valide"
        stmt.validated_at = timezone.now()
        stmt.validated_by = request.user
        stmt.save()
        logger.info("Statement %s validated by %s", stmt.id, request.user)
        seller_user = getattr(stmt.seller, "user", None)
        notify_user(
            seller_user,
            "Récapitulatif validé",
            f"Votre récapitulatif du {stmt.date.strftime('%d/%m/%Y')} ({r2(stmt.commission_total)} FDJ) a été validé."
        )
        return Response(serialize_statement(stmt, detail=True))


class AdminStatementRefuseView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin_user(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            return Response({"detail": "Le motif de refus est obligatoire."}, status=400)
        stmt = get_object_or_404(DailyCommissionStatement, pk=pk)
        if stmt.status != "envoye":
            return Response({"detail": "Transition interdite : seul un récapitulatif envoyé peut être refusé."}, status=400)
        with transaction.atomic():
            stmt.status = "refuse"
            stmt.refused_at = timezone.now()
            stmt.refused_by = request.user
            stmt.refusal_reason = reason
            stmt.save()
            CommissionItemClaim.objects.filter(statement=stmt).delete()
        logger.info("Statement %s refused by %s reason=%s", stmt.id, request.user, reason)
        seller_user = getattr(stmt.seller, "user", None)
        notify_user(
            seller_user,
            "Récapitulatif refusé",
            f"Votre récapitulatif du {stmt.date.strftime('%d/%m/%Y')} a été refusé. Motif : {reason}"
        )
        return Response(serialize_statement(stmt, detail=True))


class AdminStatementMarkPaidView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin_user(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        stmt = get_object_or_404(DailyCommissionStatement, pk=pk)
        if stmt.status != "valide":
            return Response({"detail": "Transition interdite : seul un récapitulatif validé peut être marqué payé."}, status=400)
        ref = (request.data.get("payment_reference") or "").strip()
        stmt.status = "paye"
        stmt.paid_at = timezone.now()
        stmt.paid_by = request.user
        stmt.payment_reference = ref
        stmt.save()
        logger.info("Statement %s marked paid by %s ref=%s", stmt.id, request.user, ref)
        seller_user = getattr(stmt.seller, "user", None)
        notify_user(
            seller_user,
            "Récapitulatif payé",
            f"Votre récapitulatif du {stmt.date.strftime('%d/%m/%Y')} a été marqué comme payé."
        )
        return Response(serialize_statement(stmt, detail=True))


class StatementFileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        stmt = get_object_or_404(DailyCommissionStatement, pk=pk)
        if not is_admin_user(request.user):
            seller = seller_for_user(request.user)
            if not seller or stmt.seller_id != seller.id:
                return Response({"detail": "Accès refusé."}, status=403)
        if not stmt.proof_file:
            return Response({"detail": "Aucun fichier."}, status=404)
        try:
            return FileResponse(open(stmt.proof_file.path, "rb"), as_attachment=False)
        except Exception:
            return Response({"detail": "Fichier introuvable."}, status=404)
