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
