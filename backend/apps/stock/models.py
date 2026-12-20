# apps/stock/models.py
from django.conf import settings
from django.db import models


class StockMovement(models.Model):
    class Reason(models.TextChoices):
        ORDER = "order", "Sortie sur commande"
        RESTOCK = "restock", "Réapprovisionnement"
        ADJUSTMENT = "adjustment", "Ajustement manuel"
        RETURN = "return", "Retour client"
        CANCEL = "cancel", "Annulation de commande"

    variant = models.ForeignKey(
        "products.ProductVariant", on_delete=models.CASCADE, related_name="stock_movements"
    )
    delta = models.IntegerField(help_text="Positif = entrée, négatif = sortie")
    reason = models.CharField(max_length=20, choices=Reason.choices)
    related_order = models.ForeignKey(
        "orders.Order", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="stock_movements"
    )
    note = models.CharField(max_length=300, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["variant", "-created_at"])]

    def __str__(self):
        sign = "+" if self.delta >= 0 else ""
        return f"{self.variant} : {sign}{self.delta} ({self.get_reason_display()})"