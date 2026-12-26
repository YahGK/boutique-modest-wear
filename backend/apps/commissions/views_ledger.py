from decimal import Decimal, ROUND_HALF_UP
import os

from django.conf import settings
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.commissions.models import CommissionProof, CommissionProofAllocation


def D(val):
    if val is None:
        return Decimal("0")
    try:
        return Decimal(str(val))
    except Exception:
        return Decimal("0")


def r2(val):
    return D(val).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def is_admin_user(user):
    if not user or not getattr(user, "is_authenticated", False):
        return False
    role = str(getattr(user, "role", "") or "").lower()
    return role in ("admin", "manager", "super_admin") or bool(getattr(user, "is_staff", False))


def fk_field(model, target_name):
    for f in model._meta.fields:
        if f.is_relation and getattr(f.related_model, "__name__", "") == target_name:
            return f
    return None


def get_seller_profile_for_user(user):
    from apps.sellers.models import SellerProfile
    if not user:
        return None
    u_fk = fk_field(SellerProfile, "User")
    if u_fk:
        sp = SellerProfile.objects.filter(**{u_fk.name: user}).first()
        if sp:
            return sp
    return None


def get_store_for_seller(seller):
    from apps.stores.models import SellerStore
    if not seller:
        return None
    s_fk = fk_field(SellerStore, "SellerProfile")
    if s_fk:
        st = SellerStore.objects.filter(**{s_fk.name: seller}).first()
        if st:
            return st
    # fallback slug / name
    name = getattr(seller, "commercial_name", "") or ""
    slug_try = name.strip().lower().replace(" ", "-")
    return SellerStore.objects.filter(slug=slug_try).first()


def seller_display_info(seller):
    store = get_store_for_seller(seller)
    user = getattr(seller, "user", None) if seller else None
    full_name = ""
    if user:
        full_name = user.get_full_name() if hasattr(user, "get_full_name") else ""
        if not full_name:
            full_name = getattr(user, "email", "") or getattr(user, "username", "")
    if not full_name:
        full_name = getattr(seller, "manager_name", "") or getattr(seller, "commercial_name", "") or "Vendeur"
    logo = ""
    if store and getattr(store, "logo", None):
        try:
            logo = store.logo.url
        except Exception:
            logo = ""
    if not logo and seller and getattr(seller, "logo", None):
        try:
            logo = seller.logo.url
        except Exception:
            logo = ""
    return {
        "seller_id": seller.id if seller else None,
        "store_id": store.id if store else None,
        "store_slug": getattr(store, "slug", "") if store else "",
        "commercial_name": getattr(seller, "commercial_name", "") if seller else "Boutique",
        "manager_name": full_name,
        "email": getattr(user, "email", "") if user else "",
        "phone": getattr(seller, "phone", "") if seller else "",
        "city": getattr(seller, "city", "") if seller else "",
        "country": getattr(seller, "country", "") if seller else "",
        "logo": logo,
    }


def product_image_url(product):
    if not product:
        return ""
    img = getattr(product, "image", None)
    if img:
        try:
            return img.url
        except Exception:
            pass
    for rel_name in ("images", "product_images"):
        rel = getattr(product, rel_name, None)
        if rel is not None:
            try:
                first = rel.all().first()
                if first and getattr(first, "image", None):
                    return first.image.url
            except Exception:
                pass
    return ""


def default_commission_rate(seller=None):
    try:
        from apps.commissions.models import CommissionRule
    except Exception:
        return Decimal("10.00")
    rules = list(CommissionRule.objects.all())
    if not rules:
        return Decimal("10.00")
    # Chercher regle active / par defaut / seller
    chosen = None
    for r in rules:
        is_act = getattr(r, "is_active", None)
        if is_act is False:
            continue
        for fname in ("seller", "seller_profile"):
            if hasattr(r, fname):
                val = getattr(r, fname)
                if val is not None and seller is not None and getattr(val, "id", None) == getattr(seller, "id", None):
                    chosen = r
                    break
        if chosen:
            break
        if getattr(r, "is_default", False):
            chosen = r
            break
    if not chosen:
        chosen = rules[0]
    for attr in ("rate", "percentage", "commission_rate", "value"):
        if hasattr(chosen, attr):
            val = getattr(chosen, attr)
            if val is not None:
                return D(val)
    return Decimal("10.00")


def serialize_proof(proof):
    seller = proof.seller
    s_info = seller_display_info(seller)
    allocs = []
    for a in proof.allocations.all():
        allocs.append({
            "id": a.id,
            "order_item_id": a.order_item_id,
            "sub_order_id": a.sub_order_id,
            "order_number": a.order_number,
            "product_name": a.product_name,
            "allocated_amount": float(r2(a.allocated_amount)),
        })
    try:
        reviewed_at = proof.reviewed_at.isoformat() if proof.reviewed_at else None
    except Exception:
        reviewed_at = None
    try:
        created_at = proof.created_at.isoformat() if proof.created_at else None
    except Exception:
        created_at = None
    return {
        "id": proof.id,
        "seller_id": seller.id if seller else None,
        "store_id": s_info["store_id"],
        "commercial_name": s_info["commercial_name"],
        "manager_name": s_info["manager_name"],
        "logo": s_info["logo"],
        "amount_declared": float(r2(proof.amount_declared)),
        "payment_method": proof.payment_method,
        "transaction_reference": proof.transaction_reference,
        "note": proof.note,
        "status": proof.status,
        "status_label": proof.get_status_display() if hasattr(proof, "get_status_display") else proof.status,
        "rejection_reason": proof.rejection_reason,
        "reviewed_by": getattr(proof.reviewed_by, "email", "") if proof.reviewed_by else "",
        "reviewed_at": reviewed_at,
        "created_at": created_at,
        "has_file": bool(proof.proof_file),
        "file_url": f"/api/admin/commissions/proofs/{proof.id}/file/",
        "allocations": allocs,
    }


def collect_ledger_rows(seller=None):
    from apps.orders.models import OrderItem
    try:
        from apps.orders.models import SubOrder
    except Exception:
        SubOrder = None
    try:
        from apps.orders.models import Order
    except Exception:
        Order = None
    try:
        from apps.products.models import Product
    except Exception:
        Product = None

    item_sub_fk = fk_field(OrderItem, "SubOrder")
    item_order_fk = fk_field(OrderItem, "Order")
    item_prod_fk = fk_field(OrderItem, "Product")
    sub_order_fk = fk_field(SubOrder, "Order") if SubOrder else None
    sub_seller_fk = None
    if SubOrder:
        for cand in ("SellerProfile", "User"):
            f = fk_field(SubOrder, cand)
            if f:
                sub_seller_fk = f
                break

    # Prefetch allocations par proof
    allocs = list(CommissionProofAllocation.objects.select_related("proof", "proof__seller").all())
    allocs_by_item = {}
    allocs_by_sub = {}
    allocs_by_order = {}
    for a in allocs:
        if a.order_item_id:
            allocs_by_item.setdefault(a.order_item_id, []).append(a)
        if a.sub_order_id:
            allocs_by_sub.setdefault(a.sub_order_id, []).append(a)
        if a.order_number:
            allocs_by_order.setdefault(a.order_number, []).append(a)

    excluded_order_statuses = {"annulee", "remboursee", "en_attente_paiement", "preuve_envoyee"}
    excluded_sub_statuses = {"annulee", "remboursee"}

    default_rate = default_commission_rate(seller)
    rows = []

    qs = OrderItem.objects.all().order_by("-id")
    for it in qs:
        sub = getattr(it, item_sub_fk.name, None) if item_sub_fk else None
        order = None
        if sub and sub_order_fk:
            order = getattr(sub, sub_order_fk.name, None)
        if order is None and item_order_fk:
            order = getattr(it, item_order_fk.name, None)

        # Statuts eligibility
        order_status = str(getattr(order, "status", "") or "").lower()
        sub_status = str(getattr(sub, "status", "") or "").lower()
        if order_status in excluded_order_statuses:
            continue
        if sub_status in excluded_sub_statuses:
            continue

        # Seller
        row_seller = None
        if sub and sub_seller_fk:
            cand = getattr(sub, sub_seller_fk.name, None)
            if cand is not None:
                if getattr(cand, "_meta", None) and cand._meta.model_name == "sellerprofile":
                    row_seller = cand
                else:
                    row_seller = get_seller_profile_for_user(cand)
        product = getattr(it, item_prod_fk.name, None) if item_prod_fk else None
        if not row_seller and product:
            p_seller = getattr(product, "seller", None)
            if p_seller is not None:
                if getattr(p_seller, "_meta", None) and p_seller._meta.model_name == "sellerprofile":
                    row_seller = p_seller
                else:
                    row_seller = get_seller_profile_for_user(p_seller)
        if seller is not None and row_seller is not None and row_seller.id != seller.id:
            continue

        # Infos vente
        qty = int(getattr(it, "quantity", 1) or 1)
        unit_price = D(getattr(it, "unit_price", 0) or 0)
        if not unit_price and product:
            unit_price = D(getattr(product, "promo_price", None) or getattr(product, "base_price", 0) or 0)
        line_total = D(getattr(it, "line_total", 0) or 0)
        if not line_total:
            line_total = unit_price * Decimal(qty)

        prod_name = getattr(product, "name", "") if product else (getattr(it, "product_name", "") or "Produit")
        prod_img = product_image_url(product)
        order_num = str(getattr(order, "number", "") or getattr(order, "order_number", "") or (f"CMD-{order.id}" if order else f"ITEM-{it.id}"))
        order_date = getattr(order, "created_at", None) or getattr(order, "created", None) or getattr(it, "created_at", None)
        date_str = order_date.isoformat() if hasattr(order_date, "isoformat") else ""

        # Taux : chercher Commission existante par SubOrder/Order si disponible
        rate = default_rate
        commission_amount = r2(line_total * rate / Decimal("100"))

        try:
            from apps.commissions.models import Commission
            comm_q = None
            for f in Commission._meta.fields:
                if not f.is_relation:
                    continue
                rn = getattr(f.related_model, "__name__", "")
                if rn == "SubOrder" and sub:
                    comm_q = Commission.objects.filter(**{f.name: sub}).first()
                elif rn == "Order" and order and comm_q is None:
                    comm_q = Commission.objects.filter(**{f.name: order}).first()
                elif rn == "SellerProfile" and row_seller and comm_q is None:
                    comm_q = Commission.objects.filter(**{f.name: row_seller}).first()
                if comm_q:
                    break
            if comm_q:
                for rf in ("rate", "percentage", "commission_rate"):
                    if hasattr(comm_q, rf) and getattr(comm_q, rf) is not None:
                        rate = D(getattr(comm_q, rf))
                        commission_amount = r2(line_total * rate / Decimal("100"))
                        break
                for af in ("amount", "commission_amount", "montant"):
                    if hasattr(comm_q, af) and getattr(comm_q, af) is not None and commission_amount == 0:
                        commission_amount = r2(getattr(comm_q, af))
                        break
        except Exception:
            pass

        # Allocations correspondantes
        item_allocs = list(allocs_by_item.get(it.id, []))
        if not item_allocs and sub and getattr(sub, "id", None) in allocs_by_sub:
            # Repartition proportionnelle si une preuve couvre tout le sub_order sans detail item
            sub_allocs = allocs_by_sub[sub.id]
            # On ne repartit que si un seul item ou proportion simple
            total_sub_alloc = sum((D(a.allocated_amount) for a in sub_allocs), Decimal("0"))
            if total_sub_alloc > 0:
                # attribuer proportionnellement a la ligne
                fake_amount = r2(total_sub_alloc * (line_total / max(D(getattr(sub, "subtotal", 0) or line_total), Decimal("1")))) if getattr(sub, "subtotal", 0) else r2(total_sub_alloc)
                paid_amount = fake_amount if sub_allocs[0].proof.status in ("payee", "partiellement_payee") else Decimal("0")
                latest_proof = sub_allocs[0].proof
            else:
                paid_amount = Decimal("0")
                latest_proof = None
        else:
            paid_amount = Decimal("0")
            latest_proof = None
            for a in sorted(item_allocs, key=lambda x: (x.proof.created_at, x.id)):
                if a.proof.status in ("payee", "partiellement_payee"):
                    paid_amount += D(a.allocated_amount)
                latest_proof = a.proof

        paid_amount = r2(paid_amount)
        remaining = r2(max(commission_amount - paid_amount, Decimal("0")))

        if paid_amount > 0 and remaining <= Decimal("0.01"):
            row_status = "payee"
        elif paid_amount > 0:
            row_status = "partiellement_payee"
        elif latest_proof and latest_proof.status == "refusee":
            row_status = "refusee"
        elif latest_proof and latest_proof.status == "preuve_recue":
            row_status = "preuve_recue"
        else:
            row_status = "non_envoyee"

        proof_sent = latest_proof is not None
        proof_sent_at = latest_proof.created_at.isoformat() if (latest_proof and latest_proof.created_at) else ""
        proof_obj = serialize_proof(latest_proof) if latest_proof else None

        s_info = seller_display_info(row_seller) if row_seller else {
            "seller_id": None,
            "store_id": None,
            "store_slug": "",
            "commercial_name": "Boutique",
            "manager_name": "Vendeur",
            "logo": "",
        }

        rows.append({
            "id": f"{it.id}",
            "order_item_id": it.id,
            "sub_order_id": sub.id if sub else None,
            "date_sale": date_str,
            "date_sale_display": order_date.strftime("%d/%m/%Y") if hasattr(order_date, "strftime") else "—",
            "commercial_name": s_info["commercial_name"],
            "store_slug": s_info["store_slug"],
            "logo": s_info["logo"],
            "product_name": prod_name,
            "product_image": prod_img,
            "order_number": order_num,
            "quantity": qty,
            "unit_price": float(r2(unit_price)),
            "line_total": float(r2(line_total)),
            "commission_rate": float(r2(rate)),
            "commission_amount": float(r2(commission_amount)),
            "paid_amount": float(paid_amount),
            "remaining_amount": float(remaining),
            "proof_sent": proof_sent,
            "proof_sent_at": proof_sent_at,
            "proof_sent_at_display": latest_proof.created_at.strftime("%d/%m/%Y") if (latest_proof and latest_proof.created_at) else "",
            "proof": proof_obj,
            "status": row_status,
        })

    rows.sort(key=lambda x: (x["date_sale"] or "", x["order_item_id"]), reverse=True)
    return rows


def build_seller_summary(seller, rows):
    info = seller_display_info(seller) if seller else {}
    sales_count = len(rows)
    revenue = sum((D(r["line_total"]) for r in rows), Decimal("0"))
    comm_total = sum((D(r["commission_amount"]) for r in rows), Decimal("0"))
    paid_total = sum((D(r["paid_amount"]) for r in rows), Decimal("0"))
    remaining_total = sum((D(r["remaining_amount"]) for r in rows), Decimal("0"))
    pending_proofs = sum(1 for r in rows if r["status"] == "preuve_recue")
    avg_rate = default_commission_rate(seller)
    return {
        **info,
        "sales_count": sales_count,
        "revenue_total": float(r2(revenue)),
        "commission_total": float(r2(comm_total)),
        "paid_total": float(r2(paid_total)),
        "remaining_total": float(r2(remaining_total)),
        "pending_proofs_count": pending_proofs,
        "average_rate": float(r2(avg_rate)),
    }


def allocate_proof_amount(proof, items_rows, amount):
    # items_rows: liste de dicts rows (ayant order_item_id, commission_amount, remaining_amount...)
    # Repartit amount sur les commissions des ventes couvertes, sans depasser commission_amount
    total_available = sum((D(r["commission_amount"]) for r in items_rows), Decimal("0"))
    if not items_rows or total_available <= 0:
        return
    amount = r2(amount)
    remaining_to_allocate = amount
    if amount >= total_available:
        # tout est couvert
        for r in items_rows:
            CommissionProofAllocation.objects.create(
                proof=proof,
                order_item_id=r["order_item_id"],
                sub_order_id=r.get("sub_order_id"),
                order_number=r["order_number"],
                product_name=r["product_name"],
                allocated_amount=r2(D(r["commission_amount"])),
            )
        return
    # repartition proportionnelle
    for idx, r in enumerate(items_rows):
        if idx == len(items_rows) - 1:
            share = remaining_to_allocate
        else:
            share = r2(amount * (D(r["commission_amount"]) / total_available))
            if share > remaining_to_allocate:
                share = remaining_to_allocate
        remaining_to_allocate = r2(remaining_to_allocate - share)
        CommissionProofAllocation.objects.create(
            proof=proof,
            order_item_id=r["order_item_id"],
            sub_order_id=r.get("sub_order_id"),
            order_number=r["order_number"],
            product_name=r["product_name"],
            allocated_amount=share,
        )


class AdminCommissionLedgerOverviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not is_admin_user(request.user):
            return Response({"detail": "Acces refuse."}, status=status.HTTP_403_FORBIDDEN)

        from apps.sellers.models import SellerProfile
        all_rows = collect_ledger_rows(seller=None)
        by_seller = {}
        for r in all_rows:
            # retrouver seller_id via seller profile? on utilise commercial_name en fallback
            pass

        sellers = []
        for sp in SellerProfile.objects.all().order_by("commercial_name"):
            s_rows = collect_ledger_rows(seller=sp)
            summary = build_seller_summary(sp, s_rows)
            if summary["sales_count"] > 0 or True:
                sellers.append(summary)

        return Response({"sellers": sellers})


class AdminCommissionLedgerView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not is_admin_user(request.user):
            return Response({"detail": "Acces refuse."}, status=status.HTTP_403_FORBIDDEN)

        from apps.sellers.models import SellerProfile

        seller_id = request.query_params.get("seller_id")
        product_q = (request.query_params.get("product") or "").strip().lower()
        order_q = (request.query_params.get("order") or "").strip().lower()
        date_from = (request.query_params.get("date_from") or "").strip()
        date_to = (request.query_params.get("date_to") or "").strip()
        status_q = (request.query_params.get("status") or "").strip().lower()
        unpaid_only = str(request.query_params.get("unpaid_only") or "").lower() in ("1", "true", "yes")

        sellers = []
        for sp in SellerProfile.objects.all().order_by("commercial_name"):
            s_rows_all = collect_ledger_rows(seller=sp)
            if s_rows_all or not sellers:
                sellers.append(build_seller_summary(sp, s_rows_all))

        seller = None
        if seller_id:
            seller = SellerProfile.objects.filter(pk=seller_id).first()
        if not seller and sellers:
            # choisir premier vendeur ayant des ventes, sinon premier
            first_id = sellers[0].get("seller_id")
            for s in sellers:
                if s.get("sales_count", 0) > 0:
                    first_id = s.get("seller_id")
                    break
            seller = SellerProfile.objects.filter(pk=first_id).first() if first_id else None

        all_rows = collect_ledger_rows(seller=seller) if seller else []
        rows = []
        for r in all_rows:
            if product_q and product_q not in (r["product_name"] or "").lower():
                continue
            if order_q and order_q not in (r["order_number"] or "").lower():
                continue
            if date_from and (r["date_sale"][:10] < date_from):
                continue
            if date_to and (r["date_sale"][:10] > date_to):
                continue
            if status_q and r["status"] != status_q:
                continue
            if unpaid_only and r["remaining_amount"] <= 0.01:
                continue
            rows.append(r)

        summary = build_seller_summary(seller, all_rows) if seller else {
            "seller_id": None,
            "commercial_name": "Toutes les boutiques",
            "manager_name": "",
            "sales_count": len(all_rows),
            "revenue_total": float(r2(sum((D(r["line_total"]) for r in all_rows), Decimal("0")))),
            "commission_total": float(r2(sum((D(r["commission_amount"]) for r in all_rows), Decimal("0")))),
            "paid_total": float(r2(sum((D(r["paid_amount"]) for r in all_rows), Decimal("0")))),
            "remaining_total": float(r2(sum((D(r["remaining_amount"]) for r in all_rows), Decimal("0")))),
            "pending_proofs_count": sum(1 for r in all_rows if r["status"] == "preuve_recue"),
            "average_rate": float(default_commission_rate(None)),
        }

        proofs_qs = CommissionProof.objects.select_related("seller", "store", "reviewed_by").prefetch_related("allocations")
        if seller:
            proofs_qs = proofs_qs.filter(seller=seller)
        history = [serialize_proof(p) for p in proofs_qs.order_by("-created_at")[:200]]

        return Response({
            "sellers": sellers,
            "seller_summary": summary,
            "rows": rows,
            "history": history,
            "total_rows": len(rows),
        })


class AdminCommissionProofCreateView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        if not is_admin_user(request.user):
            return Response({"detail": "Acces refuse."}, status=status.HTTP_403_FORBIDDEN)

        from apps.sellers.models import SellerProfile
        seller_id = request.data.get("seller_id")
        seller = SellerProfile.objects.filter(pk=seller_id).first()
        if not seller:
            return Response({"detail": "Vendeur introuvable."}, status=status.HTTP_400_BAD_REQUEST)

        amount = D(request.data.get("amount_declared") or 0)
        payment_method = (request.data.get("payment_method") or "").strip()
        transaction_reference = (request.data.get("transaction_reference") or "").strip()
        note = (request.data.get("note") or "").strip()
        proof_file = request.FILES.get("proof_file")

        order_item_ids = request.data.get("order_item_ids")
        if isinstance(order_item_ids, str):
            try:
                import json
                order_item_ids = json.loads(order_item_ids)
            except Exception:
                order_item_ids = [x.strip() for x in order_item_ids.split(",") if x.strip()]
        if order_item_ids and not isinstance(order_item_ids, list):
            order_item_ids = [order_item_ids]
        order_item_ids = set(int(x) for x in (order_item_ids or []))

        proof = CommissionProof.objects.create(
            seller=seller,
            store=get_store_for_seller(seller),
            amount_declared=amount,
            payment_method=payment_method,
            transaction_reference=transaction_reference,
            note=note,
            proof_file=proof_file,
            status=CommissionProof.Status.RECEIVED,
        )

        seller_rows = collect_ledger_rows(seller=seller)
        if order_item_ids:
            covered = [r for r in seller_rows if r["order_item_id"] in order_item_ids]
        else:
            covered = [r for r in seller_rows if r["remaining_amount"] > 0.01]
        if not covered and seller_rows:
            covered = seller_rows[:5]
        allocate_proof_amount(proof, covered, amount or sum((D(r["commission_amount"]) for r in covered), Decimal("0")))
        return Response(serialize_proof(proof), status=status.HTTP_201_CREATED)


class AdminCommissionProofAcceptView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin_user(request.user):
            return Response({"detail": "Acces refuse."}, status=status.HTTP_403_FORBIDDEN)
        proof = get_object_or_404(CommissionProof, pk=pk)
        if proof.status in (CommissionProof.Status.PAID, CommissionProof.Status.PARTIAL):
            return Response({"detail": "Cette preuve est deja validee."}, status=status.HTTP_400_BAD_REQUEST)

        if not proof.allocations.exists():
            seller_rows = collect_ledger_rows(seller=proof.seller)
            covered = [r for r in seller_rows if r["remaining_amount"] > 0.01]
            allocate_proof_amount(proof, covered, proof.amount_declared)

        total_covered = Decimal("0")
        for a in proof.allocations.all():
            # retrouver commission de la ligne
            pass
        # determiner payee vs partielle
        seller_rows = collect_ledger_rows(seller=proof.seller)
        alloc_item_ids = set(a.order_item_id for a in proof.allocations.all() if a.order_item_id)
        covered_rows = [r for r in seller_rows if r["order_item_id"] in alloc_item_ids]
        total_due = sum((D(r["commission_amount"]) for r in covered_rows), Decimal("0"))
        total_alloc = sum((D(a.allocated_amount) for a in proof.allocations.all()), Decimal("0"))

        proof.status = CommissionProof.Status.PAID if (total_alloc >= total_due - Decimal("0.01")) else CommissionProof.Status.PARTIAL
        proof.reviewed_by = request.user
        proof.reviewed_at = timezone.now()
        proof.rejection_reason = ""
        proof.save()
        return Response(serialize_proof(proof))


class AdminCommissionProofRefuseView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin_user(request.user):
            return Response({"detail": "Acces refuse."}, status=status.HTTP_403_FORBIDDEN)
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            return Response({"detail": "Le motif de refus est obligatoire."}, status=status.HTTP_400_BAD_REQUEST)
        proof = get_object_or_404(CommissionProof, pk=pk)
        proof.status = CommissionProof.Status.REFUSED
        proof.rejection_reason = reason
        proof.reviewed_by = request.user
        proof.reviewed_at = timezone.now()
        proof.save()
        return Response(serialize_proof(proof))


class AdminCommissionProofFileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        if not is_admin_user(request.user):
            return Response({"detail": "Acces refuse."}, status=status.HTTP_403_FORBIDDEN)
        proof = get_object_or_404(CommissionProof, pk=pk)
        if not proof.proof_file:
            return Response({"detail": "Aucun fichier."}, status=status.HTTP_404_NOT_FOUND)
        try:
            path = proof.proof_file.path
            return FileResponse(open(path, "rb"), as_attachment=False)
        except Exception:
            return Response({"detail": "Fichier introuvable."}, status=status.HTTP_404_NOT_FOUND)


class SellerCommissionProofCreateView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        seller = get_seller_profile_for_user(request.user)
        if not seller:
            return Response({"detail": "Profil vendeur introuvable."}, status=status.HTTP_403_FORBIDDEN)
        amount = D(request.data.get("amount_declared") or 0)
        proof = CommissionProof.objects.create(
            seller=seller,
            store=get_store_for_seller(seller),
            amount_declared=amount,
            payment_method=(request.data.get("payment_method") or "").strip(),
            transaction_reference=(request.data.get("transaction_reference") or "").strip(),
            note=(request.data.get("note") or "").strip(),
            proof_file=request.FILES.get("proof_file"),
            status=CommissionProof.Status.RECEIVED,
        )
        seller_rows = collect_ledger_rows(seller=seller)
        covered = [r for r in seller_rows if r["remaining_amount"] > 0.01]
        allocate_proof_amount(proof, covered, amount or sum((D(r["commission_amount"]) for r in covered), Decimal("0")))
        return Response(serialize_proof(proof), status=status.HTTP_201_CREATED)
