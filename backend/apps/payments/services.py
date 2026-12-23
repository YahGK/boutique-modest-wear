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
    if not reason or not str(reason).strip():
        raise ValueError("Un motif de refus est obligatoire.")

    proof.status = PaymentProof.Status.REFUSE
    proof.rejection_reason = reason
    proof.verified_by = by_user
    proof.verified_at = timezone.now()
    proof.save()

    order = proof.payment.order
    old_status = order.status
    new_status = _status(Order, "EN_ATTENTE_PAIEMENT")
    preuve_envoyee = _status(Order, "PREUVE_ENVOYEE")

    if old_status == preuve_envoyee:
        order.status = new_status
        order.save()
        try:
            from apps.orders.models import OrderStatusHistory
            OrderStatusHistory.objects.create(
                order=order,
                from_status=old_status,
                to_status=new_status,
                changed_by=by_user,
                note=f"Preuve refusee : {reason}",
            )
        except Exception:
            pass

    return proof
