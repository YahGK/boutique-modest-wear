"""
Service de remboursement sur un litige.
Cahier §16 : le remboursement impacte le solde vendeur (via SellerLedgerEntry
REFUND_DEBIT + SellerBalance). La plateforme conserve sa commission (approche
conservatrice). Les remboursements futurs pourront etre partages si besoin.

Idempotence : si un ledger REFUND_DEBIT existe deja pour ce litige, on skip.
"""
from decimal import Decimal

from django.db import transaction

from apps.payouts.models import SellerBalance, SellerLedgerEntry
from apps.payouts.services import get_or_create_balance


def _targets_for_dispute(dispute):
    """
    Renvoie une liste de tuples (seller, part_amount, order, suborder)
    qui doivent etre debites.

    Logique :
      - dispute sur une sous-commande  -> 1 vendeur, montant complet
      - dispute sur un article         -> vendeur de l'article, montant complet
      - dispute sur la commande seule  -> repartition au prorata des subtotals
    """
    amount = Decimal(str(dispute.refund_amount))
    order = dispute.order

    if dispute.suborder and dispute.suborder.seller:
        return [(dispute.suborder.seller, amount, order, dispute.suborder)]

    if dispute.order_item and dispute.order_item.suborder and dispute.order_item.suborder.seller:
        return [(dispute.order_item.suborder.seller, amount, order, dispute.order_item.suborder)]

    # Repartition au prorata
    suborders = list(
        order.suborders.filter(seller__isnull=False, subtotal__gt=0)
    )
    total_sub = sum((s.subtotal for s in suborders), Decimal("0"))
    if total_sub <= 0:
        return []

    targets = []
    remaining = amount
    for i, s in enumerate(suborders):
        if i == len(suborders) - 1:
            part = remaining  # dernier prend le reste pour eviter les arrondis
        else:
            part = (amount * s.subtotal / total_sub).quantize(Decimal("0.01"))
            remaining -= part
        if part > 0:
            targets.append((s.seller, part, order, s))
    return targets


def _already_processed(dispute):
    """Check idempotence : un REFUND_DEBIT existe deja pour ce litige ?"""
    prefix = f"Remboursement litige #{dispute.pk}"
    return SellerLedgerEntry.objects.filter(
        entry_type=SellerLedgerEntry.EntryType.REFUND_DEBIT,
        note__startswith=prefix,
    ).exists()


@transaction.atomic
def process_refund(dispute, by_user=None):
    """
    Traite un remboursement (un litige doit deja etre resolu et avoir
    refund_amount > 0).

    Retourne la liste des SellerLedgerEntry crees (peut etre vide si :
      - pas de refund_amount
      - deja traite (idempotence)
      - aucun vendeur concerne)

    Chaque vendeur est debite :
      - d'abord sur pending_amount (vente pas encore livree)
      - puis sur available_amount (peut passer negatif, trace dans le ledger)
    """
    if not dispute.refund_amount or Decimal(str(dispute.refund_amount)) <= 0:
        return []

    if _already_processed(dispute):
        return []

    targets = _targets_for_dispute(dispute)
    if not targets:
        return []

    created = []
    for seller, part, order, suborder in targets:
        balance = get_or_create_balance(seller)

        remaining = part
        if balance.pending_amount > 0:
            from_pending = min(balance.pending_amount, remaining)
            balance.pending_amount -= from_pending
            remaining -= from_pending
        if remaining > 0:
            balance.available_amount -= remaining  # peut passer negatif

        balance.save(update_fields=["pending_amount", "available_amount", "updated_at"])

        entry = SellerLedgerEntry.objects.create(
            seller=seller,
            entry_type=SellerLedgerEntry.EntryType.REFUND_DEBIT,
            amount=-part,
            related_order=order,
            related_suborder=suborder,
            created_by=by_user,
            note=f"Remboursement litige #{dispute.pk} : {dispute.subject}",
        )
        created.append(entry)
    return created