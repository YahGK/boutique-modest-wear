"""
Ledger financier + versements vendeurs.
- SellerLedgerEntry : chaque mouvement de fonds (vente, commission, payout, remboursement)
- SellerBalance : solde temps réel (pending = en attente livraison, available = retirable)
- SellerPayout : demande de versement (requested → approved → paid / rejected)
- SellerPayoutTransaction : paiement effectif (référence externe)
"""
from django.conf import settings
from django.db import models


class SellerLedgerEntry(models.Model):
    class EntryType(models.TextChoices):
        SALE_PENDING = "sale_pending", "Vente (en attente)"
        SALE_AVAILABLE = "sale_available", "Vente (disponible)"
        COMMISSION_DEBIT = "commission_debit", "Commission prélevée"
        PAYOUT_DEBIT = "payout_debit", "Versement effectué"
        REFUND_CREDIT = "refund_credit", "Remboursement (crédit)"
        REFUND_DEBIT = "refund_debit", "Remboursement (débit)"
        MANUAL_ADJUSTMENT = "manual_adjustment", "Ajustement manuel"

    seller = models.ForeignKey(
        "sellers.SellerProfile", on_delete=models.CASCADE, related_name="ledger_entries"
    )
    entry_type = models.CharField(max_length=24, choices=EntryType.choices, db_index=True)
    amount = models.DecimalField(
        max_digits=10, decimal_places=2,
        help_text="Montant signé (+ crédit, - débit)",
    )
    currency = models.CharField(max_length=3, default="EUR")

    related_order = models.ForeignKey(
        "orders.Order", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="ledger_entries",
    )
    related_suborder = models.ForeignKey(
        "orders.SubOrder", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="ledger_entries",
    )
    related_payout = models.ForeignKey(
        "payouts.SellerPayout", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="ledger_entries",
    )

    note = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="ledger_entries_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["seller", "-created_at"]),
            models.Index(fields=["entry_type"]),
        ]
        verbose_name = "Mouvement financier"
        verbose_name_plural = "Mouvements financiers"

    def __str__(self):
        sign = "+" if self.amount >= 0 else ""
        return f"{self.seller.commercial_name} | {sign}{self.amount}€ ({self.get_entry_type_display()})"


class SellerBalance(models.Model):
    """Solde temps réel d'un vendeur. 1:1 avec SellerProfile."""
    seller = models.OneToOneField(
        "sellers.SellerProfile", on_delete=models.CASCADE, related_name="balance"
    )
    pending_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Ventes payées mais pas encore disponibles (livraison en cours)",
    )
    available_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Montant retirable (livré et validé)",
    )
    total_earned = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Total gagné depuis le début (hors commission)",
    )
    total_paid_out = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Total déjà versé au vendeur",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Solde vendeur"
        verbose_name_plural = "Soldes vendeurs"

    def __str__(self):
        return f"{self.seller.commercial_name} — dispo: {self.available_amount}€ / en attente: {self.pending_amount}€"


class SellerPayout(models.Model):
    class Status(models.TextChoices):
        REQUESTED = "requested", "Demandé"
        APPROVED = "approved", "Approuvé"
        PAID = "paid", "Payé"
        REJECTED = "rejected", "Refusé"

    seller = models.ForeignKey(
        "sellers.SellerProfile", on_delete=models.CASCADE, related_name="payouts"
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=16, choices=Status.choices,
                              default=Status.REQUESTED, db_index=True)

    note = models.TextField(blank=True, help_text="Note de la demande (vendeur)")
    rejection_reason = models.TextField(blank=True)

    requested_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)
    processed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="payouts_processed",
    )

    class Meta:
        ordering = ["-requested_at"]

    def __str__(self):
        return f"Payout #{self.pk} — {self.seller.commercial_name} — {self.amount}€ ({self.get_status_display()})"


class SellerPayoutTransaction(models.Model):
    payout = models.OneToOneField(
        SellerPayout, on_delete=models.CASCADE, related_name="transaction"
    )
    external_reference = models.CharField(max_length=200, blank=True,
                                          help_text="Référence bancaire / virement")
    paid_at = models.DateTimeField(auto_now_add=True)
    note = models.TextField(blank=True)

    def __str__(self):
        return f"Txn payout #{self.payout_id} — {self.external_reference or 'N/A'}"
