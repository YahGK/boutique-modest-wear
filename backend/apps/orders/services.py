"""
Checkout groupé par vendeur → 1 Order + N SubOrders.
Les totaux (remise, frais de port) sont répartis proportionnellement au sous-total.
"""
from decimal import Decimal, ROUND_HALF_UP
from django.conf import settings
from django.db import transaction

from apps.cart.models import Cart
from apps.payments.models import Payment
from apps.promotions.models import Coupon
from apps.stock.models import StockMovement
from apps.notifications.utils import notify
from .models import Order, OrderItem, SubOrder


def format_measurements_text(m):
    if not m:
        return ""
    # Mode standard : la taille est déjà dans variant_label
    if m.get("mode") == "standard":
        return "Taille standard"
    parts = []
    if m.get("is_child"):
        if m.get("child_age"):
            parts.append(f"Âge : {m['child_age']} ans")
        if m.get("child_height_cm"):
            parts.append(f"Taille enfant : {m['child_height_cm']} cm")
    else:
        labels = {
            "height_cm": "Hauteur",
            "chest_cm": "Tour de poitrine",
            "waist_cm": "Tour de taille",
            "hips_cm": "Tour de hanches",
            "shoulder_width_cm": "Épaules",
            "sleeve_length_cm": "Longueur manche",
        }
        for key, label in labels.items():
            if m.get(key) not in (None, ""):
                parts.append(f"{label} : {m[key]} cm")
    if m.get("profile_name"):
        parts.append(f"(profil : {m['profile_name']})")
    return " | ".join(parts)


class CheckoutError(Exception):
    pass


def _allocate_proportional(total, weights):
    total = Decimal(total).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if not weights:
        return []
    sum_weights = sum(weights)
    if sum_weights <= 0:
        n = len(weights)
        parts = [Decimal("0.00")] * n
        if n > 0:
            parts[0] = total
        return parts
    parts = []
    for w in weights:
        parts.append((total * Decimal(w) / Decimal(sum_weights)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        ))
    delta = total - sum(parts)
    if delta != 0:
        parts[-1] += delta
    return parts


@transaction.atomic
def create_order_from_cart(*, user, validated_data):
    cart = Cart.objects.filter(user=user).first()
    items = list(cart.items.select_related("product", "variant").all()) if cart else []
    if not items:
        raise CheckoutError("Votre panier est vide.")

    address_id = validated_data.get("address_id")
    shipping_inline = validated_data.get("shipping_address")
    if address_id:
        from apps.accounts.models import Address
        try:
            addr = Address.objects.get(pk=address_id, user=user)
        except Address.DoesNotExist:
            raise CheckoutError("Adresse introuvable.")
        shipping_snapshot = {
            "full_name": addr.full_name, "phone": addr.phone,
            "line1": addr.line1, "line2": addr.line2,
            "city": addr.city, "postal_code": addr.postal_code,
            "country": addr.country,
        }
    elif shipping_inline:
        required = ["full_name", "phone", "line1", "city", "country"]
        missing = [k for k in required if not shipping_inline.get(k)]
        if missing:
            raise CheckoutError(f"Adresse incomplète : {', '.join(missing)}")
        shipping_snapshot = dict(shipping_inline)
    else:
        raise CheckoutError("Fournir address_id ou shipping_address.")

    subtotal = Decimal("0.00")
    groups = {}
    for it in items:
        subtotal += it.line_total
        seller_id = it.product.seller_id
        groups.setdefault(seller_id, []).append(it)

    group_subtotals = {}
    for seller_id, g_items in groups.items():
        group_subtotals[seller_id] = sum((i.line_total for i in g_items), Decimal("0.00"))

    discount = Decimal("0.00")
    coupon = None
    coupon_code = (validated_data.get("coupon_code") or "").strip().upper()
    if coupon_code:
        coupon = Coupon.objects.filter(code__iexact=coupon_code).first()
        if not coupon or not coupon.is_valid_now():
            raise CheckoutError("Code promo invalide ou expiré.")
        if coupon.min_purchase_amount and subtotal < coupon.min_purchase_amount:
            raise CheckoutError(f"Montant minimum requis : {coupon.min_purchase_amount} €.")
        if coupon.discount_type == Coupon.DiscountType.PERCENT:
            discount = (subtotal * coupon.discount_value / Decimal("100")).quantize(Decimal("0.01"))
        else:
            discount = min(coupon.discount_value, subtotal)

    shipping = Decimal(settings.SHIPPING_FLAT_COST)
    if subtotal >= Decimal(settings.SHIPPING_FREE_THRESHOLD):
        shipping = Decimal("0.00")
    total = (subtotal - discount + shipping).quantize(Decimal("0.01"))

    from apps.products.models import ProductVariant
    variant_ids = [it.variant_id for it in items if it.variant_id]
    locked = {
        v.id: v
        for v in ProductVariant.objects.select_for_update().filter(id__in=variant_ids)
    }
    # Agregation stock par variante (2 lignes panier du meme variant + mesures
    # differentes doivent etre additionnees avant comparaison stock).
    from collections import defaultdict as _defaultdict
    qty_by_variant = _defaultdict(int)
    for it in items:
        if it.variant_id:
            qty_by_variant[it.variant_id] += it.quantity

    for variant_id, total_qty in qty_by_variant.items():
        v = locked.get(variant_id)
        if not v or v.stock < total_qty:
            ref = next((i for i in items if i.variant_id == variant_id), None)
            pname = ref.product.name if ref else "?"
            vlabel = ""
            if ref and ref.variant:
                vlabel = f"({ref.variant.color.name}/{ref.variant.size.name})"
            dispo = v.stock if v else 0
            raise CheckoutError(
                f"Stock insuffisant pour {pname} {vlabel} "
                f"(total demande : {total_qty}, disponible : {dispo})."
            )
        if it.product.requires_measurements and not it.measurements:
            raise CheckoutError(f"Mesures manquantes pour {it.product.name}.")

    order = Order.objects.create(
        user=user,
        subtotal=subtotal, discount_total=discount,
        shipping_cost=shipping, total=total,
        shipping_address_snapshot=shipping_snapshot,
        billing_address_snapshot=shipping_snapshot,
        coupon=coupon,
        internal_note=validated_data.get("note", ""),
    )

    seller_ids_order = list(groups.keys())
    weights = [group_subtotals[sid] for sid in seller_ids_order]
    discounts_split = _allocate_proportional(discount, weights)
    shipping_split = _allocate_proportional(shipping, weights)

    suborders_by_seller = {}
    from apps.sellers.models import SellerProfile
    for i, seller_id in enumerate(seller_ids_order):
        seller = None
        if seller_id:
            seller = SellerProfile.objects.get(pk=seller_id)
        g_sub = group_subtotals[seller_id]
        g_disc = discounts_split[i]
        g_ship = shipping_split[i]
        g_total = (g_sub - g_disc + g_ship).quantize(Decimal("0.01"))
        sub = SubOrder.objects.create(
            order=order, seller=seller,
            subtotal=g_sub, discount_total=g_disc,
            shipping_cost=g_ship, total=g_total,
        )
        suborders_by_seller[seller_id] = sub

    for it in items:
        seller_id = it.product.seller_id
        sub = suborders_by_seller[seller_id]
        variant_label = ""
        if it.variant:
            variant_label = f"{it.variant.color.name} / {it.variant.size.name}"
        measurements_snapshot = dict(it.measurements) if it.measurements else {}
        OrderItem.objects.create(
            order=order,
            suborder=sub,
            product=it.product,
            variant=it.variant,
            product_name=it.product.name,
            variant_label=variant_label,
            quantity=it.quantity,
            unit_price=it.unit_price,
            line_total=it.line_total,
            measurements_snapshot=measurements_snapshot,
            measurements_text=format_measurements_text(measurements_snapshot),
        )
        if it.variant:
            v = locked[it.variant_id]
            v.stock -= it.quantity
            v.save(update_fields=["stock"])
            StockMovement.objects.create(
                variant=v, delta=-it.quantity,
                reason=StockMovement.Reason.ORDER,
                related_order=order, note=f"Commande {order.number}",
            )

    # Resolution de la methode de paiement (nouveau systeme PaymentMethod)
    pm_code = (validated_data.get("payment_method_code") or "").strip()
    pm = None
    if pm_code:
        try:
            from apps.payments.models import PaymentMethod
            pm = PaymentMethod.objects.filter(code=pm_code, is_active=True).first()
        except Exception:
            pm = None

    if pm:
        Payment.objects.create(
            order=order,
            method=pm.legacy_method or "autre",
            amount=total,
            payment_method=pm,
            payment_method_name_snapshot=pm.name,
            payment_method_details_snapshot=pm.payment_details,
            payment_method_instructions_snapshot=pm.instructions,
            payment_method_account_number_snapshot=pm.account_number,
            payment_method_account_name_snapshot=pm.account_name,
        )
    else:
        Payment.objects.create(
            order=order,
            method=validated_data.get("payment_method", "virement"),
            amount=total,
        )

    if coupon:
        coupon.used_count += 1
        coupon.save(update_fields=["used_count"])

    cart.items.all().delete()

    notify(
        user, kind="order_status",
        title=f"Commande {order.number} reçue",
        message="Merci ! Téléversez votre preuve de paiement pour finaliser.",
        link=f"/account/orders/{order.number}",
    )
    return order
