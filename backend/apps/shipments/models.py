# apps/shipments/models.py
from django.db import models


class Shipment(models.Model):
    class Status(models.TextChoices):
        EN_PREPARATION = "en_preparation", "En préparation"
        EXPEDIEE = "expediee", "Expédiée"
        EN_TRANSIT = "en_transit", "En transit"
        LIVREE = "livree", "Livrée"
        RETOURNEE = "retournee", "Retournée"

    order = models.OneToOneField(
        "orders.Order", on_delete=models.CASCADE, related_name="shipment"
    )
    status = models.CharField(max_length=20, choices=Status.choices,
                              default=Status.EN_PREPARATION)

    carrier = models.CharField(max_length=100, blank=True)
    tracking_number = models.CharField(max_length=120, blank=True)
    tracking_url = models.URLField(blank=True)

    shipped_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Livraison {self.order.number} — {self.get_status_display()}"