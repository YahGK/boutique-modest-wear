from rest_framework import serializers
from .models import PaymentProof


def _get_shop_info(seller):
    """Best-effort shop info. Falls back to seller if SellerStore absent."""
    if not seller:
        return {
            "shop_id": None, "shop_name": "Maison Modest",
            "seller_id": None, "seller_name": "Plateforme",
            "seller_manager": "", "seller_city": "",
        }
    shop_id = None
    shop_name = seller.commercial_name
    try:
        from apps.stores.models import SellerStore
        store = SellerStore.objects.filter(seller=seller).first()
        if store:
            shop_id = store.id
            shop_name = (
                getattr(store, "name", None)
                or getattr(store, "shop_name", None)
                or seller.commercial_name
            )
    except Exception:
        pass
    return {
        "shop_id": shop_id,
        "shop_name": shop_name,
        "seller_id": seller.id,
        "seller_name": seller.commercial_name,
        "seller_manager": getattr(seller, "manager_name", "") or "",
        "seller_city": getattr(seller, "city", "") or "",
    }


def _client_full_name(user, addr=None):
    addr = addr or {}
    if addr.get("full_name"):
        return addr["full_name"]
    if user is not None and hasattr(user, "get_full_name"):
        try:
            full = (user.get_full_name() or "").strip()
            if full:
                return full
        except Exception:
            pass
    return getattr(user, "email", "") or ""


class AdminPaymentProofSerializer(serializers.ModelSerializer):
    """Flat list serializer (enriched)."""
    order = serializers.IntegerField(source="payment.order_id", read_only=True)
    order_number = serializers.SerializerMethodField()
    order_status = serializers.SerializerMethodField()
    order_status_display = serializers.SerializerMethodField()
    order_total = serializers.SerializerMethodField()
    expected_amount = serializers.SerializerMethodField()
    user_email = serializers.SerializerMethodField()
    client_name = serializers.SerializerMethodField()
    method = serializers.SerializerMethodField()
    method_display = serializers.SerializerMethodField()
    shops = serializers.SerializerMethodField()
    file_url = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()
    is_pdf = serializers.SerializerMethodField()
    verified_by_email = serializers.SerializerMethodField()
    is_archived = serializers.SerializerMethodField()

    class Meta:
        model = PaymentProof
        fields = [
            "id", "order", "order_number", "order_status", "order_status_display",
            "order_total", "expected_amount",
            "user_email", "client_name",
            "method", "method_display", "shops",
            "file", "file_url", "file_name", "is_pdf",
            "note", "status", "rejection_reason",
            "verified_by", "verified_by_email", "verified_at", "uploaded_at",
            "archived_at", "archive_expires_at", "is_archived",
        ]

    def _order(self, obj):
        try:
            return obj.payment.order
        except Exception:
            return None

    def get_order_number(self, obj):
        o = self._order(obj); return o.number if o else None

    def get_order_status(self, obj):
        o = self._order(obj); return o.status if o else None

    def get_order_status_display(self, obj):
        o = self._order(obj); return o.get_status_display() if o else None

    def get_order_total(self, obj):
        o = self._order(obj); return str(o.total) if o else None

    def get_expected_amount(self, obj):
        try: return str(obj.payment.amount)
        except Exception: return None

    def get_user_email(self, obj):
        o = self._order(obj)
        return o.user.email if o and o.user_id else None

    def get_client_name(self, obj):
        o = self._order(obj)
        if not o: return None
        return _client_full_name(o.user, o.shipping_address_snapshot)

    def get_method(self, obj):
        try: return obj.payment.method
        except Exception: return None

    def get_method_display(self, obj):
        try: return obj.payment.get_method_display()
        except Exception: return None

    def get_shops(self, obj):
        o = self._order(obj)
        if not o: return []
        seen, out = set(), []
        for sub in o.suborders.select_related("seller").all():
            key = (sub.seller_id, sub.seller.commercial_name if sub.seller else "Maison Modest")
            if key in seen: continue
            seen.add(key)
            info = _get_shop_info(sub.seller)
            out.append({"seller_id": info["seller_id"], "shop_id": info["shop_id"], "shop_name": info["shop_name"]})
        return out

    def get_file_url(self, obj):
        return f"/payments/proofs/{obj.id}/file/"

    def get_file_name(self, obj):
        name = obj.file.name if obj.file else ""
        return name.rsplit("/", 1)[-1] if name else None

    def get_is_pdf(self, obj):
        return (obj.file.name if obj.file else "").lower().endswith(".pdf")

    def get_verified_by_email(self, obj):
        return obj.verified_by.email if obj.verified_by_id else None

    def get_is_archived(self, obj):
        return obj.archived_at is not None


class AdminPaymentProofBriefSerializer(serializers.ModelSerializer):
    """Nested proof serializer for client/order groups."""
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    file_url = serializers.SerializerMethodField()
    verified_by_email = serializers.SerializerMethodField()
    is_pdf = serializers.SerializerMethodField()
    file_name = serializers.SerializerMethodField()

    class Meta:
        model = PaymentProof
        fields = [
            "id", "status", "status_display",
            "uploaded_at", "verified_at",
            "verified_by_email", "rejection_reason",
            "note", "file_url", "file_name", "is_pdf",
        ]

    def get_file_url(self, obj):
        return f"/payments/proofs/{obj.id}/file/"

    def get_verified_by_email(self, obj):
        return obj.verified_by.email if obj.verified_by_id else None

    def get_is_pdf(self, obj):
        return (obj.file.name if obj.file else "").lower().endswith(".pdf")

    def get_file_name(self, obj):
        name = obj.file.name if obj.file else ""
        return name.rsplit("/", 1)[-1] if name else None


class AdminPaymentOrderSummarySerializer(serializers.Serializer):
    """Light order summary for the grouped-by-client view."""
    id = serializers.IntegerField()
    number = serializers.CharField()
    created_at = serializers.DateTimeField()
    status = serializers.CharField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    discount_total = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    shipping_cost = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    total = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    total_quantity = serializers.SerializerMethodField()
    payment = serializers.SerializerMethodField()
    shops = serializers.SerializerMethodField()
    current_proof = serializers.SerializerMethodField()
    proofs_history = serializers.SerializerMethodField()
    can_accept = serializers.SerializerMethodField()
    can_refuse = serializers.SerializerMethodField()

    def get_total_quantity(self, obj):
        try:
            return sum(it.quantity for it in obj.items.all())
        except Exception:
            return 0

    def get_payment(self, obj):
        if not getattr(obj, "payment", None):
            return None
        p = obj.payment
        return {
            "id": p.id, "method": p.method, "method_display": p.get_method_display(),
            "amount": str(p.amount), "note": p.note,
        }

    def get_shops(self, obj):
        seen, out = set(), []
        for sub in obj.suborders.all():
            key = (sub.seller_id, sub.seller.commercial_name if sub.seller else "Maison Modest")
            if key in seen: continue
            seen.add(key)
            info = _get_shop_info(sub.seller)
            out.append({
                "seller_id": info["seller_id"], "shop_id": info["shop_id"],
                "shop_name": info["shop_name"], "seller_name": info["seller_name"],
            })
        return out

    def _proofs(self, obj):
        if not getattr(obj, "payment", None):
            return []
        return list(obj.payment.proofs.all())

    def get_current_proof(self, obj):
        ps = self._proofs(obj)
        if not ps: return None
        return AdminPaymentProofBriefSerializer(ps[0], context=self.context).data

    def get_proofs_history(self, obj):
        return AdminPaymentProofBriefSerializer(self._proofs(obj), many=True, context=self.context).data

    def get_can_accept(self, obj):
        ps = self._proofs(obj)
        return bool(ps and ps[0].status == PaymentProof.Status.EN_ATTENTE)

    def get_can_refuse(self, obj):
        return self.get_can_accept(obj)


class AdminPaymentItemSerializer(serializers.Serializer):
    """Full item detail. `shop` is injected by the parent serializer."""
    id = serializers.IntegerField()
    product_id = serializers.IntegerField()
    product_name = serializers.CharField()
    current_product_name = serializers.SerializerMethodField()
    sku = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()
    category = serializers.SerializerMethodField()
    shop = serializers.SerializerMethodField()
    variant_label = serializers.CharField(allow_blank=True)
    size = serializers.SerializerMethodField()
    color = serializers.SerializerMethodField()
    quantity = serializers.IntegerField()
    unit_price = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    current_unit_price = serializers.SerializerMethodField()
    price_changed = serializers.SerializerMethodField()
    measurements = serializers.JSONField(source="measurements_snapshot")
    measurements_text = serializers.CharField(allow_blank=True)

    def get_current_product_name(self, obj):
        return obj.product.name if obj.product else obj.product_name

    def get_sku(self, obj):
        try:
            if obj.variant and obj.variant.sku: return obj.variant.sku
            if obj.product:
                vv = obj.product.variants.first()
                if vv and vv.sku: return vv.sku
        except Exception: pass
        return ""

    def get_image(self, obj):
        try:
            if obj.product:
                main = obj.product.images.filter(is_main=True).first() or obj.product.images.first()
                if main and main.image:
                    return self.context["request"].build_absolute_uri(main.image.url)
        except Exception: pass
        return ""

    def get_category(self, obj):
        try:
            if obj.product:
                cat = obj.product.categories.first()
                if cat: return cat.name
        except Exception: pass
        return ""

    def get_shop(self, obj):
        """Overridden by parent via context['_shop_override']."""
        override = self.context.get("_shop_override")
        if override:
            return override
        seller = obj.product.seller if obj.product else None
        return _get_shop_info(seller)

    def get_size(self, obj):
        try:
            if obj.variant and obj.variant.size: return obj.variant.size.name
        except Exception: pass
        return ""

    def get_color(self, obj):
        try:
            if obj.variant and obj.variant.color: return obj.variant.color.name
        except Exception: pass
        return ""

    def get_current_unit_price(self, obj):
        try:
            if obj.variant: return str(obj.variant.effective_price)
            if obj.product: return str(obj.product.effective_price)
        except Exception: pass
        return str(obj.unit_price)

    def get_price_changed(self, obj):
        try:
            cur = obj.variant.effective_price if obj.variant else (obj.product.effective_price if obj.product else obj.unit_price)
            return cur != obj.unit_price
        except Exception: return False


class AdminPaymentOrderDetailSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    number = serializers.CharField()
    created_at = serializers.DateTimeField()
    updated_at = serializers.DateTimeField()
    paid_at = serializers.DateTimeField(allow_null=True)
    cancelled_at = serializers.DateTimeField(allow_null=True)
    status = serializers.CharField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    currency = serializers.CharField()
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    discount_total = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    shipping_cost = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    total = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)
    shipping_address = serializers.JSONField(source="shipping_address_snapshot")
    internal_note = serializers.CharField(allow_blank=True)
    client = serializers.SerializerMethodField()
    items = serializers.SerializerMethodField()
    suborders = serializers.SerializerMethodField()
    payment = serializers.SerializerMethodField()
    current_proof = serializers.SerializerMethodField()
    proofs_history = serializers.SerializerMethodField()

    def get_client(self, obj):
        u = obj.user
        addr = obj.shipping_address_snapshot or {}
        return {
            "user_id": u.id,
            "email": u.email,
            "full_name": _client_full_name(u, addr),
            "phone": addr.get("phone") or getattr(u, "phone", "") or "",
        }

    def get_items(self, obj):
        out = []
        for sub in obj.suborders.all():
            shop_info = _get_shop_info(sub.seller)
            for item in sub.items.all():
                ctx = dict(self.context)
                ctx["_shop_override"] = shop_info
                data = AdminPaymentItemSerializer(item, context=ctx).data
                data["suborder_id"] = sub.id
                data["suborder_number"] = sub.number
                out.append(data)
        return out

    def get_suborders(self, obj):
        out = []
        for sub in obj.suborders.all():
            info = _get_shop_info(sub.seller)
            out.append({
                "id": sub.id, "number": sub.number,
                "seller_id": info["seller_id"], "shop_id": info["shop_id"],
                "shop_name": info["shop_name"], "seller_name": info["seller_name"],
                "seller_manager": info["seller_manager"], "seller_city": info["seller_city"],
                "subtotal": str(sub.subtotal),
                "discount_total": str(sub.discount_total),
                "shipping_cost": str(sub.shipping_cost),
                "total": str(sub.total),
                "commission_total": str(sub.commission_total),
                "seller_payout_total": str(sub.seller_payout_total),
                "status": sub.status, "status_display": sub.get_status_display(),
                "item_ids": [it.id for it in sub.items.all()],
            })
        return out

    def get_payment(self, obj):
        if not getattr(obj, "payment", None): return None
        p = obj.payment
        return {
            "id": p.id, "method": p.method, "method_display": p.get_method_display(),
            "amount": str(p.amount), "note": p.note,
            "created_at": p.created_at,
        }

    def _proofs(self, obj):
        if not getattr(obj, "payment", None): return []
        return list(obj.payment.proofs.all())

    def get_current_proof(self, obj):
        ps = self._proofs(obj)
        if not ps: return None
        return AdminPaymentProofBriefSerializer(ps[0], context=self.context).data

    def get_proofs_history(self, obj):
        return AdminPaymentProofBriefSerializer(self._proofs(obj), many=True, context=self.context).data
