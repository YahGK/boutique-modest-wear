from rest_framework import serializers
from .models import Order, SubOrder, OrderItem, OrderStatusHistory


def _store_info(seller):
    """Best-effort shop info. Falls back to seller if no SellerStore."""
    if not seller:
        return {
            "shop_id": None, "shop_name": "Maison Modest",
            "seller_id": None, "seller_name": "Plateforme",
            "seller_manager": "", "seller_email": "", "seller_phone": "",
            "address": "", "phone": "", "city": "",
        }
    shop_id = None
    shop_name = seller.commercial_name
    address = ""
    phone = ""
    city = getattr(seller, "city", "") or ""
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
            address = getattr(store, "address", "") or getattr(store, "line1", "") or ""
            phone = getattr(store, "phone", "") or ""
            city = getattr(store, "city", "") or city
    except Exception:
        pass
    return {
        "shop_id": shop_id,
        "shop_name": shop_name,
        "seller_id": seller.id,
        "seller_name": seller.commercial_name,
        "seller_manager": getattr(seller, "manager_name", "") or "",
        "seller_email": getattr(seller, "email", "") or "",
        "seller_phone": getattr(seller, "phone", "") or "",
        "address": address or getattr(seller, "address", "") or "",
        "phone": phone or getattr(seller, "phone", "") or "",
        "city": city,
    }


class AdminOrderItemSerializer(serializers.ModelSerializer):
    product_slug = serializers.SerializerMethodField()
    product_image = serializers.SerializerMethodField()
    sku = serializers.SerializerMethodField()
    size = serializers.SerializerMethodField()
    color = serializers.SerializerMethodField()
    category = serializers.SerializerMethodField()
    occasion = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id", "product", "product_slug", "product_name", "product_image",
            "sku", "size", "color", "category", "occasion",
            "variant_label", "quantity", "unit_price", "line_total",
            "measurements_snapshot", "measurements_text",
        ]

    def get_product_slug(self, obj):
        return getattr(obj.product, "slug", None) if obj.product_id else None

    def get_product_image(self, obj):
        try:
            if obj.product:
                img = obj.product.images.filter(is_main=True).first() or obj.product.images.first()
                if img and img.image:
                    request = self.context.get("request")
                    url = img.image.url
                    return request.build_absolute_uri(url) if request else url
        except Exception:
            pass
        return None

    def get_sku(self, obj):
        try:
            if obj.variant and obj.variant.sku:
                return obj.variant.sku
            if obj.product:
                v = obj.product.variants.first()
                if v and v.sku:
                    return v.sku
        except Exception:
            pass
        return ""

    def get_size(self, obj):
        try:
            if obj.variant and obj.variant.size:
                return obj.variant.size.name
        except Exception:
            pass
        return ""

    def get_color(self, obj):
        try:
            if obj.variant and obj.variant.color:
                return obj.variant.color.name
        except Exception:
            pass
        return ""

    def get_category(self, obj):
        try:
            if obj.product:
                c = obj.product.categories.first()
                if c:
                    return c.name
        except Exception:
            pass
        return ""

    def get_occasion(self, obj):
        try:
            if obj.product:
                o = obj.product.occasions.first()
                if o:
                    return o.name
        except Exception:
            pass
        return ""


class AdminSubOrderSerializer(serializers.ModelSerializer):
    seller_name = serializers.SerializerMethodField()
    shop = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    items = AdminOrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = SubOrder
        fields = [
            "id", "number", "seller", "seller_name", "shop",
            "status", "status_display",
            "subtotal", "discount_total", "shipping_cost", "total",
            "commission_total", "seller_payout_total",
            "items",
        ]

    def get_seller_name(self, obj):
        return getattr(obj.seller, "commercial_name", None) if obj.seller_id else "Plateforme"

    def get_shop(self, obj):
        return _store_info(obj.seller)


class AdminOrderListSerializer(serializers.ModelSerializer):
    user_email = serializers.SerializerMethodField()
    client_name = serializers.SerializerMethodField()
    client_phone = serializers.SerializerMethodField()
    suborder_count = serializers.SerializerMethodField()
    item_count = serializers.SerializerMethodField()
    store_names = serializers.SerializerMethodField()
    seller_names = serializers.SerializerMethodField()
    payment_status = serializers.SerializerMethodField()
    payment_status_display = serializers.SerializerMethodField()
    payment_proof_id = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    is_archived = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id", "number", "status", "status_display", "currency",
            "subtotal", "discount_total", "shipping_cost", "total",
            "user", "user_email", "client_name", "client_phone",
            "suborder_count", "item_count", "store_names", "seller_names",
            "payment_status", "payment_status_display", "payment_proof_id",
            "created_at", "paid_at", "shipped_at", "delivered_at", "cancelled_at",
            "archived_at", "archive_expires_at", "is_archived",
        ]

    def get_is_archived(self, obj):
        return obj.archived_at is not None

    def get_is_archived(self, obj):
        return obj.archived_at is not None

    def _addr(self, obj):
        return obj.shipping_address_snapshot or {}

    def get_user_email(self, obj):
        return getattr(obj.user, "email", None) if obj.user_id else None

    def get_client_name(self, obj):
        addr = self._addr(obj)
        if addr.get("full_name"):
            return addr["full_name"]
        u = obj.user
        if u and hasattr(u, "get_full_name"):
            try:
                fn = (u.get_full_name() or "").strip()
                if fn:
                    return fn
            except Exception:
                pass
        return getattr(u, "email", "") or ""

    def get_client_phone(self, obj):
        addr = self._addr(obj)
        return addr.get("phone") or getattr(obj.user, "phone", "") or ""

    def get_suborder_count(self, obj):
        try:
            return len(list(obj.suborders.all())) if hasattr(obj, "suborders") else 0
        except Exception:
            return 0

    def get_item_count(self, obj):
        try:
            return sum(it.quantity for it in obj.items.all())
        except Exception:
            return 0

    def get_store_names(self, obj):
        names = []
        try:
            for sub in obj.suborders.all():
                info = _store_info(sub.seller)
                if info["shop_name"] not in names:
                    names.append(info["shop_name"])
        except Exception:
            pass
        return names

    def get_seller_names(self, obj):
        names = []
        try:
            for sub in obj.suborders.all():
                if sub.seller_id and sub.seller:
                    n = sub.seller.commercial_name
                    if n not in names:
                        names.append(n)
        except Exception:
            pass
        return names

    def _latest_proof(self, obj):
        try:
            proofs = list(obj.payment.proofs.all())
            return proofs[0] if proofs else None
        except Exception:
            return None

    def get_payment_status(self, obj):
        p = self._latest_proof(obj)
        return p.status if p else None

    def get_payment_status_display(self, obj):
        p = self._latest_proof(obj)
        return p.get_status_display() if p else None

    def get_payment_proof_id(self, obj):
        p = self._latest_proof(obj)
        return p.id if p else None


class AdminOrderDetailSerializer(serializers.ModelSerializer):
    user_email = serializers.SerializerMethodField()
    client_name = serializers.SerializerMethodField()
    client_phone = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    is_archived = serializers.SerializerMethodField()
    suborders = AdminSubOrderSerializer(many=True, read_only=True)
    items = AdminOrderItemSerializer(many=True, read_only=True)
    payment_info = serializers.SerializerMethodField()
    payment_proofs = serializers.SerializerMethodField()
    status_history = serializers.SerializerMethodField()
    shipments = serializers.SerializerMethodField()
    disputes = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id", "number", "status", "status_display", "currency",
            "user", "user_email", "client_name", "client_phone",
            "subtotal", "discount_total", "shipping_cost", "total",
            "shipping_address_snapshot", "billing_address_snapshot",
            "internal_note",
            "suborders", "items",
            "payment_info", "payment_proofs", "status_history",
            "shipments", "disputes",
            "created_at", "updated_at", "paid_at",
            "shipped_at", "delivered_at", "cancelled_at",
            "archived_at", "archive_expires_at", "is_archived",
        ]

    def get_is_archived(self, obj):
        return obj.archived_at is not None

    def _addr(self, obj):
        return obj.shipping_address_snapshot or {}

    def get_user_email(self, obj):
        return getattr(obj.user, "email", None) if obj.user_id else None

    def get_client_name(self, obj):
        addr = self._addr(obj)
        if addr.get("full_name"):
            return addr["full_name"]
        return getattr(obj.user, "email", "") or ""

    def get_client_phone(self, obj):
        addr = self._addr(obj)
        return addr.get("phone") or getattr(obj.user, "phone", "") or ""

    def get_payment_info(self, obj):
        try:
            p = obj.payment
        except Exception:
            return None
        pm = None
        try:
            if getattr(p, "payment_method_id", None):
                from apps.payments.models import PaymentMethod
                pm = PaymentMethod.objects.filter(pk=p.payment_method_id).first()
        except Exception:
            pm = None
        try:
            return {
                "id": p.id,
                "method": p.method,
                "method_display": p.get_method_display() if hasattr(p, "get_method_display") else p.method,
                "amount": str(p.amount),
                "note": getattr(p, "note", "") or "",
                "payment_method": pm.id if pm else None,
                "payment_method_name": getattr(p, "payment_method_name_snapshot", "") or (pm.name if pm else None),
                "payment_method_details": getattr(p, "payment_method_details_snapshot", "") or (pm.payment_details if pm else None),
                "payment_method_account_number": getattr(p, "payment_method_account_number_snapshot", "") or (pm.account_number if pm else None),
                "payment_method_account_name": getattr(p, "payment_method_account_name_snapshot", "") or (pm.account_name if pm else None),
            }
        except Exception:
            return None
    def get_payment_proofs(self, obj):
        try:
            proofs = list(obj.payment.proofs.all())
            return [
                {
                    "id": p.id,
                    "status": p.status,
                    "status_display": p.get_status_display(),
                    "note": p.note or "",
                    "rejection_reason": p.rejection_reason or "",
                    "file_url": f"/payments/proofs/{p.id}/file/",
                    "uploaded_at": p.uploaded_at.isoformat() if p.uploaded_at else None,
                    "verified_at": p.verified_at.isoformat() if p.verified_at else None,
                    "verified_by_email": p.verified_by.email if p.verified_by_id else None,
                }
                for p in proofs
            ]
        except Exception:
            return []

    def get_status_history(self, obj):
        try:
            history = obj.status_history.order_by("created_at")
            return [
                {
                    "id": h.id,
                    "from_status": h.from_status,
                    "to_status": h.to_status,
                    "note": h.note or "",
                    "changed_by_email": h.changed_by.email if h.changed_by_id else None,
                    "created_at": h.created_at.isoformat() if h.created_at else None,
                }
                for h in history
            ]
        except Exception:
            return []

    def get_shipments(self, obj):
        try:
            from apps.shipping.models import Shipment
            shipments = Shipment.objects.filter(order=obj).select_related("carrier").order_by("-id")
            return [
                {
                    "id": s.id, "number": s.number, "status": s.status,
                    "carrier": s.carrier.name if s.carrier_id else None,
                    "tracking_number": s.tracking_number,
                }
                for s in shipments
            ]
        except Exception:
            return []

    def get_disputes(self, obj):
        try:
            from apps.disputes.models import Dispute
            disputes = Dispute.objects.filter(order=obj).order_by("-id")
            return [
                {"id": d.id, "subject": d.subject, "type": d.type, "status": d.status}
                for d in disputes
            ]
        except Exception:
            return []
