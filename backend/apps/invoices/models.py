"""
App invoices — factures PDF multi-vendeurs.
- Facture SUBORDER : 1 par sous-commande (pour le vendeur)
- Facture GLOBAL   : 1 par commande (pour le client)
Chaque facture = PDF persiste dans media/invoices/.
"""
import uuid

from django.db import models
from django.utils import timezone


def invoice_number():
    year = timezone.now().year
    return f"FAC-{year}-{uuid.uuid4().hex[:8].upper()}"


class Invoice(models.Model):
    class Kind(models.TextChoices):
        GLOBAL = "global", "Commande complete"
        SUBORDER = "suborder", "Sous-commande vendeur"

    number = models.CharField(max_length=40, unique=True, default=invoice_number, editable=False)
    kind = models.CharField(max_length=20, choices=Kind.choices, db_index=True)

    order = models.ForeignKey(
        "orders.Order", on_delete=models.CASCADE, related_name="invoices",
    )
    suborder = models.ForeignKey(
        "orders.SubOrder", on_delete=models.CASCADE, related_name="invoices",
        null=True, blank=True,
    )
    seller = models.ForeignKey(
        "sellers.SellerProfile", on_delete=models.CASCADE, related_name="invoices",
        null=True, blank=True,
    )

    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    shipping = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    commission = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Commission plateforme (0 pour facture globale)",
    )
    seller_amount = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        help_text="Montant net vendeur (0 pour facture globale)",
    )

    pdf_file = models.FileField(upload_to="invoices/", blank=True, null=True)
    generated_at = models.DateTimeField(auto_now_add=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["order", "kind"]),
            models.Index(fields=["seller", "-created_at"]),
        ]

    def __str__(self):
        return f"{self.number} — {self.get_kind_display()} (order {self.order.number})"