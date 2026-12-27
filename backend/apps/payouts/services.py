"""
Services du ledger financier.
Toutes les opérations sont atomiques et créent un SellerLedgerEntry.
"""
from decimal import Decimal
from django.db import transaction
from django.utils import timezone

from .models import (
    SellerLedgerEntry, SellerBalance, SellerPayout, SellerPayoutTransaction,
)


def get_or_create_balance(seller) -> SellerBalance:
    balance, _ = SellerBalance.objects.get_or_create(seller=seller)
    return balance


@transaction.atomic
def credit_seller_pending(seller, amount, *, order=None, suborder=None, note=""):
    """
    Crédite le pending (vente payée mais pas encore livrée).
    Appelé à l'acceptation du paiement.
    """
    amount = Decimal(amount).quantize(Decimal("0.01"))
    if amount <= 0:
        return None
    balance = get_or_create_balance(seller)
    balance.pending_amount += amount
    balance.total_earned += amount
    balance.save(update_fields=["pending_amount", "total_earned", "updated_at"])
    return SellerLedgerEntry.objects.create(
        seller=seller,
        entry_type=SellerLedgerEntry.EntryType.SALE_PENDING,
        amount=amount,
        related_order=order,
        related_suborder=suborder,
        note=note or f"Vente créditée (en attente)",
    )


@transaction.atomic
def move_pending_to_available(seller, amount, *, order=None, suborder=None, note=""):
    """
    Déplace du pending → available (commande livrée).
    """
    amount = Decimal(amount).quantize(Decimal("0.01"))
    if amount <= 0:
        return None
    balance = get_or_create_balance(seller)
    if balance.pending_amount < amount:
        amount = balance.pending_amount  # garde-fou
    balance.pending_amount -= amount
    balance.available_amount += amount
    balance.save(update_fields=["pending_amount", "available_amount", "updated_at"])
    return SellerLedgerEntry.objects.create(
        seller=seller,
        entry_type=SellerLedgerEntry.EntryType.SALE_AVAILABLE,
        amount=amount,
        related_order=order,
        related_suborder=suborder,
        note=note or "Vente libérée (livrée)",
    )


@transaction.atomic
def debit_commission(seller, amount, *, order=None, suborder=None, note=""):
    """
    Enregistre la commission dans le ledger (traçabilité).
    Ne touche pas au balance : la commission est déjà déduite du seller_payout_total
    (côté SubOrder). C'est purement de la traçabilité comptable.
    """
    amount = Decimal(amount).quantize(Decimal("0.01"))
    if amount <= 0:
        return None
    return SellerLedgerEntry.objects.create(
        seller=seller,
        entry_type=SellerLedgerEntry.EntryType.COMMISSION_DEBIT,
        amount=-amount,
        related_order=order,
        related_suborder=suborder,
        note=note or "Commission plateforme",
    )


@transaction.atomic
def create_payout_request(seller, amount, *, note=""):
    """
    Crée une demande de versement.
    Vérifie que le solde available est suffisant.
    """
    amount = Decimal(amount).quantize(Decimal("0.01"))
    if amount <= 0:
        raise ValueError("Montant invalide.")
    balance = get_or_create_balance(seller)
    if balance.available_amount < amount:
        raise ValueError(
            f"Solde disponible insuffisant ({balance.available_amount}€ disponibles)."
        )
    payout = SellerPayout.objects.create(
        seller=seller, amount=amount, note=note,
        status=SellerPayout.Status.REQUESTED,
    )
    return payout


@transaction.atomic
def mark_payout_paid(payout: SellerPayout, *, by_user, reference="", note=""):
    """
    Marque un payout comme PAYÉ.
    Débite le available du vendeur.
    """
    if payout.status == SellerPayout.Status.PAID:
        raise ValueError("Ce versement est déjà payé.")
    if payout.status == SellerPayout.Status.REJECTED:
        raise ValueError("Ce versement a été refusé.")

    balance = get_or_create_balance(payout.seller)
    if balance.available_amount < payout.amount:
        raise ValueError(
            f"Solde disponible insuffisant ({balance.available_amount}€ vs {payout.amount}€)."
        )

    balance.available_amount -= payout.amount
    balance.total_paid_out += payout.amount
    balance.save(update_fields=["available_amount", "total_paid_out", "updated_at"])

    payout.status = SellerPayout.Status.PAID
    payout.processed_at = timezone.now()
    payout.processed_by = by_user
    payout.save(update_fields=["status", "processed_at", "processed_by"])

    SellerPayoutTransaction.objects.create(
        payout=payout, external_reference=reference, note=note,
    )
    SellerLedgerEntry.objects.create(
        seller=payout.seller,
        entry_type=SellerLedgerEntry.EntryType.PAYOUT_DEBIT,
        amount=-payout.amount,
        related_payout=payout,
        created_by=by_user,
        note=f"Versement {reference}" if reference else "Versement effectué",
    )
    return payout


@transaction.atomic
def reject_payout(payout: SellerPayout, *, by_user, reason):
    if not reason.strip():
        raise ValueError("Motif obligatoire.")
    if payout.status == SellerPayout.Status.PAID:
        raise ValueError("Impossible de refuser un versement déjà payé.")
    payout.status = SellerPayout.Status.REJECTED
    payout.rejection_reason = reason.strip()
    payout.processed_at = timezone.now()
    payout.processed_by = by_user
    payout.save(update_fields=["status", "rejection_reason", "processed_at", "processed_by"])
    return payout
