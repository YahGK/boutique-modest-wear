"""
Services paiement — acceptation/refus de preuves.
Commission par vendeur via apps.commissions.services.get_commission_rule.
"""
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.orders.models import Order, SubOrder
from apps.payments.models import PaymentProof
from apps.payouts.services import credit_seller_pending

DEFAULT_COMMISSION_RATE = Decimal("0.10")


def _get_commission_rate(seller=None):
    """Retourne le taux de commission (Decimal 0..1) pour un vendeur.

    Priorite : CommissionRule ciblant ce vendeur -> regle globale -> 10%.
    """
    try:
        from apps.commissions.services import get_commission_rule
        rule = get_commission_rule(seller)
        if rule and rule.rule_type == "percent":
            return (Decimal(rule.rate_percent) / Decimal("100")).quantize(Decimal("0.0001"))
    except Exception:
        pass
    return DEFAULT_COMMISSION_RATE


def _status(model_or_instance, name):
    Status = getattr(model_or_instance, "Status", None)
    if Status is not None and hasattr(Status, name):
        return getattr(Status, name)
    return name.lower()


def _iter_suborders(order):
    rel = getattr(order, "suborders", None)
    if rel is not None:
        return rel.all()
    return order.suborder_set.all()


@transaction.atomic
def accept_payment_proof(proof, by_user=None, note=""):
    if proof.status != PaymentProof.Status.EN_ATTENTE:
        raise ValueError("Cette preuve a deja ete traitee.")

    proof.status = PaymentProof.Status.ACCEPTE
    proof.verified_by = by_user
    proof.verified_at = timezone.now()
    proof.save()

    order = proof.payment.order
    old_status = order.status
    new_status = _status(Order, "PAIEMENT_VERIFIE")
    order.status = new_status
    if hasattr(order, "paid_at"):
        order.paid_at = timezone.now()
    order.save()

    try:
        from apps.orders.models import OrderStatusHistory
        OrderStatusHistory.objects.create(
            order=order,
            from_status=old_status,
            to_status=new_status,
            changed_by=by_user,
            note=note or "Paiement verifie par l'admin",
        )
    except Exception:
        pass

    for suborder in _iter_suborders(order):
        rate = _get_commission_rate(suborder.seller)
        _create_commission_for_suborder(suborder, rate, order, by_user)

    try:
        order.try_archive()
    except Exception:
        pass

    return proof


def _create_commission_for_suborder(suborder, rate, order, by_user):
    from apps.commissions.models import Commission

    subtotal = Decimal(getattr(suborder, "subtotal", 0) or 0)

    if suborder.seller is None:
        suborder.commission_total = subtotal
        suborder.seller_payout_total = Decimal("0")
        suborder.status = _status(SubOrder, "EN_PREPARATION")
        suborder.save()
        return

    commission_amount = (subtotal * rate).quantize(Decimal("0.01"))
    seller_amount = (subtotal - commission_amount).quantize(Decimal("0.01"))

    suborder.commission_total = commission_amount
    suborder.seller_payout_total = seller_amount
    suborder.status = _status(SubOrder, "EN_PREPARATION")
    suborder.save()

    Commission.objects.create(
        order=order,
        suborder=suborder,
        seller=suborder.seller,
        rule=None,
        base_amount=subtotal,
        rate_applied=rate,
        fixed_applied=Decimal("0"),
        amount=commission_amount,
        note=f"Commission {rate * 100:.2f}% - sous-commande {suborder.number}",
    )

    credit_seller_pending(
        suborder.seller, seller_amount,
        order=order, suborder=suborder,
        note=f"Vente sous-commande {suborder.number}",
    )


@transaction.atomic
def refuse_payment_proof(proof, by_user=None, reason=""):
    """
    Refuse une preuve de paiement. La commande repasse a EN_ATTENTE_PAIEMENT
    (le client peut envoyer une nouvelle preuve). Pas d'annulation, pas de
    restock, pas de retour panier.
    """
    if not reason or not str(reason).strip():
        raise ValueError("Un motif de refus est obligatoire.")
    if proof.status == PaymentProof.Status.REFUSE:
        raise ValueError("Cette preuve a deja ete refusee.")
    if proof.status == PaymentProof.Status.ACCEPTE:
        raise ValueError("Impossible de refuser une preuve deja acceptee.")

    reason_clean = str(reason).strip()
    order = proof.payment.order
    old_order_status = order.status

    # 1. Marquer la preuve refusee
    proof.status = PaymentProof.Status.REFUSE
    proof.rejection_reason = reason_clean
    proof.verified_by = by_user
    proof.verified_at = timezone.now()
    proof.save()

    # 2. Faire repasser la commande en attente de paiement si elle etait en preuve_envoyee
    preuve_envoyee = _status(Order, "PREUVE_ENVOYEE")
    en_attente = _status(Order, "EN_ATTENTE_PAIEMENT")
    if old_order_status == preuve_envoyee:
        order.status = en_attente
        order.save(update_fields=["status", "updated_at"])
        try:
            from apps.orders.models import OrderStatusHistory
            OrderStatusHistory.objects.create(
                order=order,
                from_status=old_order_status,
                to_status=en_attente,
                changed_by=by_user,
                note=f"Preuve refusee : {reason_clean}",
            )
        except Exception:
            pass

    # Signature conservee pour ne pas casser les appelants : cart_summary vide
    return proof, {"returned": 0, "skipped": 0, "unavailable": []}


def _restock_order_items_for_refusal(order):
    """Remet les quantites en stock (miroir de _restock_order du panneau admin)."""
    from apps.stock.models import StockMovement
    for item in order.items.select_related("variant").all():
        if item.variant_id and item.variant:
            v = item.variant
            v.stock += item.quantity
            v.save(update_fields=["stock"])
            StockMovement.objects.create(
                variant=v, delta=item.quantity,
                reason=StockMovement.Reason.CANCEL,
                related_order=order,
                note=f"Annulation (refus paiement) {order.number}",
            )


def _return_order_items_to_cart(order):
    """
    Copie les OrderItems dans le panier du client.
    - Idempotent : fusionne les quantites si une ligne identique existe (meme
      produit + variante + mesures).
    - Skip les produits inactifs / non approuves / variantes inactives.
    - Conserve les mesures personnalisees.
    """
    from apps.cart.models import Cart, CartItem
    from apps.products.models import Product

    user = order.user
    if not user:
        return {"returned": 0, "skipped": 0, "unavailable": []}

    cart, _ = Cart.objects.get_or_create(user=user)
    returned = 0
    skipped = 0
    unavailable = []

    items = list(order.items.select_related(
        "product", "variant", "variant__size", "variant__color",
    ).all())

    for item in items:
        prod = item.product
        if not prod or not prod.is_active or prod.moderation_status != Product.ModerationStatus.APPROVED:
            unavailable.append({
                "product_name": item.product_name,
                "reason": "Produit indisponible ou archive",
            })
            skipped += 1
            continue

        variant = item.variant
        if variant and not variant.is_active:
            unavailable.append({
                "product_name": item.product_name,
                "variant": item.variant_label,
                "reason": "Variante indisponible",
            })
            skipped += 1
            continue

        measurements = item.measurements_snapshot or {}

        # Cherche une ligne panier identique (produit + variante + mesures)
        existing = None
        candidates = CartItem.objects.filter(cart=cart, product=prod, variant=variant)
        for ci in candidates:
            if (ci.measurements or {}) == (measurements or {}):
                existing = ci
                break

        if existing:
            existing.quantity += item.quantity
            existing.save(update_fields=["quantity"])
        else:
            CartItem.objects.create(
                cart=cart,
                product=prod,
                variant=variant,
                quantity=item.quantity,
                measurements=measurements,
            )
        returned += 1

    return {"returned": returned, "skipped": skipped, "unavailable": unavailable}
