from decimal import Decimal, ROUND_HALF_UP
from collections import defaultdict
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.commissions.models import CommissionProof, CommissionProofAllocation


def D(v):
    try:
        return Decimal(str(v if v is not None else 0))
    except Exception:
        return Decimal("0")


def r2(v):
    return D(v).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def is_admin(user):
    role = str(getattr(user, "role", "") or "").lower()
    return bool(getattr(user, "is_staff", False)) or role in ("admin", "manager", "super_admin")


def fk_field(model, target):
    for f in model._meta.fields:
        if f.is_relation and getattr(f.related_model, "__name__", "") == target:
            return f.name
    return None


def seller_for_user(user):
    from apps.sellers.models import SellerProfile
    if not user:
        return None
    f = fk_field(SellerProfile, "User")
    return SellerProfile.objects.filter(**{f: user}).first() if f else None


def store_for_seller(seller):
    from apps.stores.models import SellerStore
    if not seller:
        return None
    f = fk_field(SellerStore, "SellerProfile")
    if f:
        st = SellerStore.objects.filter(**{f: seller}).first()
        if st:
            return st
    name = (getattr(seller, "commercial_name", "") or "").strip().lower().replace(" ", "-")
    return SellerStore.objects.filter(slug=name).first()


def seller_info(seller):
    store = store_for_seller(seller)
    user = getattr(seller, "user", None) if seller else None
    full = ""
    if user:
        full = (user.get_full_name() if hasattr(user, "get_full_name") else "") or getattr(user, "email", "") or ""
    full = full or getattr(seller, "manager_name", "") or getattr(seller, "commercial_name", "") or "Vendeur"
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
        "store_id": store.id if store else None,
        "store_slug": getattr(store, "slug", "") if store else "",
        "commercial_name": getattr(seller, "commercial_name", "") if seller else "Boutique",
        "manager_name": full,
        "email": getattr(user, "email", "") if user else "",
        "phone": getattr(seller, "phone", "") if seller else "",
        "city": getattr(seller, "city", "") if seller else "",
        "country": getattr(seller, "country", "") if seller else "",
        "logo": logo,
    }


def prod_image(product):
    if not product:
        return ""
    img = getattr(product, "image", None)
    if img:
        try:
            return img.url
        except Exception:
            pass
    for rel in ("images", "product_images"):
        m = getattr(product, rel, None)
        if m is not None:
            try:
                first = m.all().first()
                if first and getattr(first, "image", None):
                    return first.image.url
            except Exception:
                pass
    return ""


def rate_for(seller):
    from apps.commissions.models import CommissionRule
    rules = list(CommissionRule.objects.all())
    if not rules:
        return Decimal("10.00")
    chosen = None
    for r in rules:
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
        val = getattr(chosen, a, None)
        if val is not None:
            return D(val)
    return Decimal("10.00")


def ser_proof(p):
    info = seller_info(p.seller)
    return {
        "id": p.id,
        "seller_id": p.seller_id,
        "store_id": info["store_id"],
        "commercial_name": info["commercial_name"],
        "manager_name": info["manager_name"],
        "logo": info["logo"],
        "amount_declared": float(r2(p.amount_declared)),
        "payment_method": p.payment_method,
        "transaction_reference": p.transaction_reference,
        "note": p.note,
        "status": p.status,
        "status_label": p.get_status_display() if hasattr(p, "get_status_display") else p.status,
        "rejection_reason": p.rejection_reason,
        "reviewed_by": getattr(p.reviewed_by, "email", "") if p.reviewed_by else "",
        "reviewed_at": p.reviewed_at.isoformat() if p.reviewed_at else None,
        "created_at": p.created_at.isoformat() if p.created_at else None,
        "has_file": bool(p.proof_file),
        "file_url": f"/api/admin/commissions/proofs/{p.id}/file/",
        "allocations": [{
            "id": a.id,
            "order_item_id": a.order_item_id,
            "sub_order_id": a.sub_order_id,
            "order_number": a.order_number,
            "product_name": a.product_name,
            "allocated_amount": float(r2(a.allocated_amount)),
        } for a in p.allocations.all()],
    }


def ledger_rows(seller=None):
    from apps.orders.models import OrderItem, SubOrder
    item_sub = fk_field(OrderItem, "SubOrder")
    item_ord = fk_field(OrderItem, "Order")
    item_prod = fk_field(OrderItem, "Product")
    sub_ord = fk_field(SubOrder, "Order")
    sub_seller = fk_field(SubOrder, "SellerProfile") or fk_field(SubOrder, "User")

    items = list(OrderItem.objects.all().order_by("-id"))
    sub_items = defaultdict(list)
    sub_total_line = defaultdict(lambda: Decimal("0"))
    if item_sub:
        for it in items:
            sub = getattr(it, item_sub, None)
            if sub is not None:
                sub_items[sub.id].append(it)
                line = D(getattr(it, "line_total", 0) or 0)
                if not line:
                    line = D(getattr(it, "unit_price", 0) or 0) * Decimal(int(getattr(it, "quantity", 1) or 1))
                sub_total_line[sub.id] += line

    sub_comm = {}
    for sub in SubOrder.objects.all():
        val = getattr(sub, "commission_total", None)
        if val is not None and D(val) > 0:
            sub_comm[sub.id] = D(val)

    try:
        from apps.commissions.models import Commission
        comm_sub_fk = fk_field(Commission, "SubOrder")
        comm_ord_fk = fk_field(Commission, "Order")
        amount_fields = [a for a in ("amount", "commission_amount", "montant") if hasattr(Commission, a)]
        for c in Commission.objects.all():
            amt = None
            for af in amount_fields:
                v = getattr(c, af, None)
                if v is not None:
                    amt = D(v)
                    break
            if amt is None:
                continue
            if comm_sub_fk:
                sub = getattr(c, comm_sub_fk, None)
                if sub and sub.id not in sub_comm:
                    sub_comm[sub.id] = amt
            elif comm_ord_fk:
                order = getattr(c, comm_ord_fk, None)
                if order:
                    subs = list(SubOrder.objects.filter(**{sub_ord: order})) if sub_ord else []
                    if subs:
                        share = amt / Decimal(len(subs))
                        for sub in subs:
                            if sub.id not in sub_comm:
                                sub_comm[sub.id] = share
    except Exception:
        pass

    all_allocs = list(CommissionProofAllocation.objects.select_related("proof").all())
    by_item = defaultdict(list)
    for a in all_allocs:
        if a.order_item_id:
            by_item[a.order_item_id].append(a)

    excluded_o = {"annulee", "remboursee", "en_attente_paiement", "preuve_envoyee"}
    excluded_s = {"annulee", "remboursee"}
    def_rate = rate_for(seller)
    out = []

    for it in items:
        sub = getattr(it, item_sub, None) if item_sub else None
        order = None
        if sub and sub_ord:
            order = getattr(sub, sub_ord, None)
        if order is None and item_ord:
            order = getattr(it, item_ord, None)

        order_status = str(getattr(order, "status", "") or "").lower()
        sub_status = str(getattr(sub, "status", "") or "").lower()
        if order_status in excluded_o or sub_status in excluded_s:
            continue

        rseller = None
        if sub and sub_seller:
            cand = getattr(sub, sub_seller, None)
            if cand is not None:
                rseller = cand if getattr(getattr(cand, "_meta", None), "model_name", "") == "sellerprofile" else seller_for_user(cand)
        product = getattr(it, item_prod, None) if item_prod else None
        if not rseller and product:
            ps = getattr(product, "seller", None)
            if ps is not None:
                rseller = ps if getattr(getattr(ps, "_meta", None), "model_name", "") == "sellerprofile" else seller_for_user(ps)

        if rseller is None:
            continue
        if seller is not None and rseller.id != seller.id:
            continue

        qty = int(getattr(it, "quantity", 1) or 1)
        unit = D(getattr(it, "unit_price", 0) or 0)
        line = D(getattr(it, "line_total", 0) or 0)
        if not line:
            line = unit * Decimal(qty)
        if not unit and product:
            unit = D(getattr(product, "promo_price", None) or getattr(product, "base_price", 0) or 0)

        rate = def_rate
        if sub and sub.id in sub_comm and sub_total_line.get(sub.id, Decimal("0")) > 0:
            comm = r2(sub_comm[sub.id] * (line / sub_total_line[sub.id]))
        else:
            comm = r2(line * rate / Decimal("100"))

        paid = Decimal("0")
        last_p = None
        for a in sorted(by_item.get(it.id, []), key=lambda x: (x.proof.created_at, x.id)):
            if a.proof.status in ("payee", "partiellement_payee"):
                paid += D(a.allocated_amount)
            last_p = a.proof
        paid = r2(min(paid, comm))
        rem = r2(max(comm - paid, Decimal("0")))

        if paid > 0 and rem <= Decimal("0.01"):
            st = "payee"
        elif paid > 0:
            st = "partiellement_payee"
        elif last_p and last_p.status == "refusee":
            st = "refusee"
        elif last_p and last_p.status == "preuve_recue":
            st = "preuve_recue"
        else:
            st = "non_envoyee"

        info = seller_info(rseller)
        pname = getattr(product, "name", "") if product else (getattr(it, "product_name", "") or "Produit")
        onum = str(getattr(order, "number", "") or getattr(order, "order_number", "") or (f"CMD-{order.id}" if order else f"ITEM-{it.id}"))
        odate = getattr(order, "created_at", None) or getattr(it, "created_at", None)

        out.append({
            "id": str(it.id),
            "order_item_id": it.id,
            "sub_order_id": sub.id if sub else None,
            "date_sale": odate.isoformat() if hasattr(odate, "isoformat") else "",
            "date_sale_display": odate.strftime("%d/%m/%Y") if hasattr(odate, "strftime") else "—",
            "commercial_name": info["commercial_name"],
            "store_slug": info["store_slug"],
            "logo": info["logo"],
            "product_name": pname,
            "product_image": prod_image(product),
            "order_number": onum,
            "quantity": qty,
            "unit_price": float(r2(unit)),
            "line_total": float(r2(line)),
            "commission_rate": float(r2(rate)),
            "commission_amount": float(r2(comm)),
            "paid_amount": float(paid),
            "remaining_amount": float(rem),
            "proof_sent": last_p is not None,
            "proof_sent_at": last_p.created_at.isoformat() if (last_p and last_p.created_at) else "",
            "proof_sent_at_display": last_p.created_at.strftime("%d/%m/%Y") if (last_p and last_p.created_at) else "",
            "proof": ser_proof(last_p) if last_p else None,
            "status": st,
        })

    out.sort(key=lambda x: (x["date_sale"] or "", x["order_item_id"]), reverse=True)
    return out


def daily_summary(rows):
    by_date = defaultdict(lambda: {
        "commission_total": Decimal("0"),
        "paid_total": Decimal("0"),
        "remaining_total": Decimal("0"),
        "sales_count": 0,
        "order_numbers": set(),
    })
    for r in rows:
        d = (r.get("date_sale") or "")[:10] or "unknown"
        by_date[d]["commission_total"] += D(r["commission_amount"])
        by_date[d]["paid_total"] += D(r["paid_amount"])
        by_date[d]["remaining_total"] += D(r["remaining_amount"])
        by_date[d]["sales_count"] += 1
        if r.get("order_number"):
            by_date[d]["order_numbers"].add(r["order_number"])
    out = []
    for d in sorted(by_date.keys(), reverse=True):
        v = by_date[d]
        parts = d.split("-")
        display = f"{parts[2]}/{parts[1]}/{parts[0]}" if len(parts) == 3 else d
        out.append({
            "date": d,
            "date_display": display,
            "commission_total": float(r2(v["commission_total"])),
            "paid_total": float(r2(v["paid_total"])),
            "remaining_total": float(r2(v["remaining_total"])),
            "sales_count": v["sales_count"],
            "order_numbers": sorted(list(v["order_numbers"])),
        })
    return out


def summary(seller, rows):
    info = seller_info(seller) if seller else {}
    return {
        **info,
        "sales_count": len(rows),
        "revenue_total": float(r2(sum((D(r["line_total"]) for r in rows), Decimal("0")))),
        "commission_total": float(r2(sum((D(r["commission_amount"]) for r in rows), Decimal("0")))),
        "paid_total": float(r2(sum((D(r["paid_amount"]) for r in rows), Decimal("0")))),
        "remaining_total": float(r2(sum((D(r["remaining_amount"]) for r in rows), Decimal("0")))),
        "pending_proofs_count": sum(1 for r in rows if r["status"] == "preuve_recue"),
        "average_rate": float(r2(rate_for(seller))),
    }


def allocate(proof, rows, amount):
    if not rows:
        return
    rem = r2(amount)
    ordered = sorted(rows, key=lambda x: x["order_item_id"])
    for r in ordered:
        if rem <= Decimal("0.01"):
            break
        due = D(r["remaining_amount"])
        take = r2(due if due <= rem else rem)
        if take > 0:
            CommissionProofAllocation.objects.create(
                proof=proof,
                order_item_id=r["order_item_id"],
                sub_order_id=r.get("sub_order_id"),
                order_number=r["order_number"],
                product_name=r["product_name"],
                allocated_amount=take,
            )
            rem = r2(rem - take)


def make_proof(request, seller):
    rows = ledger_rows(seller)
    unpaid = [r for r in rows if r["remaining_amount"] > 0.01]

    single = request.data.get("order_item_id")
    raw_ids = request.data.get("order_item_ids")

    if single:
        target = [r for r in unpaid if str(r["order_item_id"]) == str(single)]
        if not target:
            raise ValueError("Vente introuvable ou commission déjà réglée.")
    elif raw_ids is not None:
        import json
        try:
            ids = json.loads(raw_ids) if isinstance(raw_ids, str) else list(raw_ids)
        except Exception:
            ids = [x.strip() for x in str(raw_ids).split(",") if x.strip()]
        if not ids:
            raise ValueError("Aucune vente sélectionnée.")
        ids_set = set(str(x) for x in ids)
        target = [r for r in unpaid if str(r["order_item_id"]) in ids_set]
        if not target:
            raise ValueError("Les ventes sélectionnées sont déjà réglées ou introuvables.")
    else:
        target = unpaid
        if not target:
            raise ValueError("Aucune commission à régler.")

    total_rem = sum((D(r["remaining_amount"]) for r in target), Decimal("0"))
    amount = D(request.data.get("amount_declared") or 0)
    if amount <= 0:
        amount = total_rem
    if amount > total_rem + Decimal("0.01"):
        raise ValueError(f"Le montant déclaré dépasse le reste dû ({r2(total_rem)} FDJ).")

    proof = CommissionProof.objects.create(
        seller=seller,
        store=store_for_seller(seller),
        amount_declared=r2(amount),
        payment_method=(request.data.get("payment_method") or "").strip(),
        transaction_reference=(request.data.get("transaction_reference") or "").strip(),
        note=(request.data.get("note") or "").strip(),
        proof_file=request.FILES.get("proof_file"),
        status=CommissionProof.Status.RECEIVED,
    )
    allocate(proof, target, amount)
    return proof


class AdminCommissionLedgerView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not is_admin(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        from apps.sellers.models import SellerProfile

        sellers = []
        for sp in SellerProfile.objects.all().order_by("commercial_name"):
            sellers.append(summary(sp, ledger_rows(sp)))

        qp = request.query_params
        sid = qp.get("seller_id")
        seller = SellerProfile.objects.filter(pk=sid).first() if sid else None
        if not seller and sellers:
            fid = sellers[0]["seller_id"]
            for s in sellers:
                if s["sales_count"] > 0:
                    fid = s["seller_id"]
                    break
            seller = SellerProfile.objects.filter(pk=fid).first() if fid else None

        all_rows = ledger_rows(seller) if seller else []
        rows = []
        pq = (qp.get("product") or "").strip().lower()
        oq = (qp.get("order") or "").strip().lower()
        df = (qp.get("date_from") or "").strip()
        dt = (qp.get("date_to") or "").strip()
        sq = (qp.get("status") or "").strip().lower()
        unpaid_only = str(qp.get("unpaid_only") or "").lower() in ("1", "true", "yes")

        for r in all_rows:
            if pq and pq not in r["product_name"].lower():
                continue
            if oq and oq not in r["order_number"].lower():
                continue
            if df and r["date_sale"][:10] < df:
                continue
            if dt and r["date_sale"][:10] > dt:
                continue
            if sq and r["status"] != sq:
                continue
            if unpaid_only and r["remaining_amount"] <= 0.01:
                continue
            rows.append(r)

        summ = summary(seller, all_rows) if seller else {
            "seller_id": None,
            "commercial_name": "Toutes les boutiques",
            "manager_name": "",
            "sales_count": len(all_rows),
            "revenue_total": float(r2(sum((D(r["line_total"]) for r in all_rows), Decimal("0")))),
            "commission_total": float(r2(sum((D(r["commission_amount"]) for r in all_rows), Decimal("0")))),
            "paid_total": float(r2(sum((D(r["paid_amount"]) for r in all_rows), Decimal("0")))),
            "remaining_total": float(r2(sum((D(r["remaining_amount"]) for r in all_rows), Decimal("0")))),
            "pending_proofs_count": sum(1 for r in all_rows if r["status"] == "preuve_recue"),
            "average_rate": float(r2(rate_for(None))),
        }

        qs = CommissionProof.objects.select_related("seller", "store", "reviewed_by").prefetch_related("allocations")
        if seller:
            qs = qs.filter(seller=seller)
        hist = [ser_proof(p) for p in qs.order_by("-created_at")[:200]]

        return Response({
            "sellers": sellers,
            "seller_summary": summ,
            "rows": rows,
            "history": hist,
            "total_rows": len(rows),
            "daily": daily_summary(rows),
        })


class SellerCommissionLedgerView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        seller = seller_for_user(request.user)
        if not seller:
            return Response({"detail": "Profil vendeur introuvable."}, status=403)
        rows = ledger_rows(seller)
        qs = CommissionProof.objects.filter(seller=seller).select_related("reviewed_by").prefetch_related("allocations")
        hist = [ser_proof(p) for p in qs.order_by("-created_at")[:100]]
        return Response({
            "seller_summary": summary(seller, rows),
            "rows": rows,
            "history": hist,
            "daily": daily_summary(rows),
        })


class AdminCommissionProofCreateView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        if not is_admin(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        from apps.sellers.models import SellerProfile
        seller = SellerProfile.objects.filter(pk=request.data.get("seller_id")).first()
        if not seller:
            return Response({"detail": "Vendeur introuvable."}, status=400)
        try:
            proof = make_proof(request, seller)
        except ValueError as e:
            return Response({"detail": str(e)}, status=400)
        return Response(ser_proof(proof), status=201)


class SellerCommissionProofCreateView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        seller = seller_for_user(request.user)
        if not seller:
            return Response({"detail": "Profil vendeur introuvable."}, status=403)
        try:
            proof = make_proof(request, seller)
        except ValueError as e:
            return Response({"detail": str(e)}, status=400)
        return Response(ser_proof(proof), status=201)


class AdminCommissionProofAcceptView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        proof = get_object_or_404(CommissionProof, pk=pk)
        if proof.status in ("payee", "partiellement_payee"):
            return Response({"detail": "Cette preuve est déjà validée."}, status=400)
        if not proof.allocations.exists():
            return Response({"detail": "Aucune allocation à valider."}, status=400)

        rows = ledger_rows(proof.seller)
        row_map = {r["order_item_id"]: r for r in rows}
        alloc_by_item = defaultdict(lambda: Decimal("0"))
        for a in proof.allocations.all():
            if a.order_item_id:
                alloc_by_item[a.order_item_id] += D(a.allocated_amount)

        is_partial = False
        for item_id, amt in alloc_by_item.items():
            row = row_map.get(item_id)
            if not row:
                continue
            old_paid = D(row["paid_amount"])
            due = D(row["commission_amount"])
            if old_paid + amt < due - Decimal("0.01"):
                is_partial = True
                break

        proof.status = "partiellement_payee" if is_partial else "payee"
        proof.reviewed_by = request.user
        proof.reviewed_at = timezone.now()
        proof.rejection_reason = ""
        proof.save()
        return Response(ser_proof(proof))


class AdminCommissionProofRefuseView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not is_admin(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            return Response({"detail": "Le motif de refus est obligatoire."}, status=400)
        proof = get_object_or_404(CommissionProof, pk=pk)
        if proof.status in ("payee", "partiellement_payee"):
            return Response({"detail": "Impossible de refuser une preuve déjà validée."}, status=400)
        proof.status = "refusee"
        proof.rejection_reason = reason
        proof.reviewed_by = request.user
        proof.reviewed_at = timezone.now()
        proof.save()
        return Response(ser_proof(proof))


class AdminCommissionProofFileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        proof = get_object_or_404(CommissionProof, pk=pk)
        seller = seller_for_user(request.user)
        allowed = is_admin(request.user) or (seller and proof.seller_id == seller.id)
        if not allowed:
            return Response({"detail": "Accès refusé."}, status=403)
        if not proof.proof_file:
            return Response({"detail": "Aucun fichier."}, status=404)
        try:
            return FileResponse(open(proof.proof_file.path, "rb"), as_attachment=False)
        except Exception:
            return Response({"detail": "Fichier introuvable."}, status=404)


class AdminCommissionLedgerOverviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not is_admin(request.user):
            return Response({"detail": "Accès refusé."}, status=403)
        from apps.sellers.models import SellerProfile
        sellers = [summary(sp, ledger_rows(sp)) for sp in SellerProfile.objects.all().order_by("commercial_name")]
        return Response({"sellers": sellers})


class SellerCommissionOverdueView(APIView):
    """GET /api/seller/commissions/overdue/

    Retourne :
    - overdue_days : jours passes avec commissions non envoyees
    - total_due : montant total des commissions en retard
    - max_days_late : nombre max de jours de retard
    - admin_messages : rappels envoyes par l'admin
    - suspension_threshold_days : seuil pour avertissement
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from collections import defaultdict
        seller = seller_for_user(request.user)
        if not seller:
            return Response({"detail": "Profil vendeur introuvable."}, status=403)

        from apps.orders.models import OrderItem
        today = timezone.now().date()

        items = list(
            OrderItem.objects
            .filter(suborder__seller=seller, commission_claim__isnull=True)
            .select_related("suborder__order")
        )

        by_date = defaultdict(list)
        for it in items:
            if not it.suborder_id:
                continue
            order = it.suborder.order
            date = order.created_at.date()
            if date < today:
                by_date[date].append(it)

        rate = rate_for(seller)

        overdue_days = []
        for date, day_items in sorted(by_date.items()):
            days_late = (today - date).days
            subtotal = Decimal("0")
            for it in day_items:
                line_total = D(getattr(it, "line_total", 0) or 0)
                if not line_total:
                    line_total = D(getattr(it, "unit_price", 0) or 0) * Decimal(int(getattr(it, "quantity", 1) or 1))
                subtotal += line_total
            commission_total = (subtotal * rate / Decimal("100"))
            overdue_days.append({
                "date": date.isoformat(),
                "days_late": days_late,
                "items_count": len(day_items),
                "amount_due": float(r2(commission_total)),
            })

        admin_messages = []
        try:
            from apps.notifications.models import Notification
            notifs = list(
                Notification.objects
                .filter(user=request.user, kind="admin_message")
                .order_by("-created_at")[:5]
            )
            for n in notifs:
                admin_messages.append({
                    "title": getattr(n, "title", ""),
                    "message": getattr(n, "message", ""),
                    "created_at": n.created_at.isoformat() if getattr(n, "created_at", None) else None,
                })
        except Exception:
            pass

        return Response({
            "overdue_days": overdue_days,
            "total_due": float(r2(sum((D(d["amount_due"]) for d in overdue_days), Decimal("0")))),
            "max_days_late": max((d["days_late"] for d in overdue_days), default=0),
            "admin_messages": admin_messages,
            "suspension_threshold_days": 5,
        })