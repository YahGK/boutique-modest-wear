from django.db import transaction

from apps.commissions.services import create_commissions_for_order
from apps.orders.models import Order

from .models import PaymentProof


@transaction.atomic
def accept_payment_proof(proof, *, by_user):
    """Accept a pending proof, update the order and create seller commissions."""
    locked_proof = (
        PaymentProof.objects.select_for_update()
        .select_related("payment")
        .get(pk=proof.pk)
    )
    order = Order.objects.select_for_update().get(pk=locked_proof.payment.order_id)

    if locked_proof.status != PaymentProof.Status.EN_ATTENTE:
        raise ValueError("Cette preuve a deja ete traitee.")

    allowed_statuses = (
        Order.Status.EN_ATTENTE_PAIEMENT,
        Order.Status.PREUVE_ENVOYEE,
    )
    if order.status not in allowed_statuses:
        raise ValueError("Le statut de la commande ne permet pas de valider ce paiement.")

    locked_proof.accept(by_user=by_user)
    order.set_status(
        Order.Status.PAIEMENT_VERIFIE,
        by_user=by_user,
        note="Preuve de paiement acceptee.",
    )
    create_commissions_for_order(order)
    return locked_proof


@transaction.atomic
def refuse_payment_proof(proof, *, by_user, reason):
    """Refuse a pending proof and return the order to awaiting payment."""
    reason = (reason or "").strip()
    if not reason:
        raise ValueError("Le motif de refus est obligatoire.")

    locked_proof = (
        PaymentProof.objects.select_for_update()
        .select_related("payment")
        .get(pk=proof.pk)
    )
    order = Order.objects.select_for_update().get(pk=locked_proof.payment.order_id)

    if locked_proof.status != PaymentProof.Status.EN_ATTENTE:
        raise ValueError("Cette preuve a deja ete traitee.")

    allowed_statuses = (
        Order.Status.EN_ATTENTE_PAIEMENT,
        Order.Status.PREUVE_ENVOYEE,
    )
    if order.status not in allowed_statuses:
        raise ValueError("Le statut de la commande ne permet pas de refuser ce paiement.")

    locked_proof.refuse(by_user=by_user, reason=reason)
    if order.status == Order.Status.PREUVE_ENVOYEE:
        order.set_status(
            Order.Status.EN_ATTENTE_PAIEMENT,
            by_user=by_user,
            note=f"Preuve de paiement refusee : {reason}",
        )
    return locked_proof
<<<<<<< Updated upstream
=======
"""Services paiement — P0.1 + P0.3 + P0.5 + B (credit_seller_pending)."""
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.commissions.models import Commission, CommissionRule
from apps.orders.models import Order, SubOrder
from apps.payments.models import PaymentProof
from apps.payouts.services import credit_seller_pending

DEFAULT_COMMISSION_RATE = Decimal("0.10")


def _get_commission_rate():
    try:
        rule = CommissionRule.objects.filter(is_active=True).order_by("-priority", "-id").first()
    except Exception:
        rule = None
    if rule is None:
        return DEFAULT_COMMISSION_RATE
    rate_percent = getattr(rule, "rate_percent", None)
    if rate_percent is not None:
        return (Decimal(rate_percent) / Decimal("100")).quantize(Decimal("0.0001"))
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

    rate = _get_commission_rate()
    for suborder in _iter_suborders(order):
        _create_commission_for_suborder(suborder, rate, order, by_user)

    return proof


def _create_commission_for_suborder(suborder, rate, order, by_user):
    """Cree une Commission + credite le solde vendeur via payout service.

    Cas special : suborder.seller is None (produit plateforme).
    Pas de Commission, pas de SellerBalance, pas de Ledger.
    """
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

    # Refactor B : appelle le service officiel payouts pour credit + ledger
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
>>>>>>> Stashed changes
