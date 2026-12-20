"""
App shipping — livraison centralisée multi-vendeurs.
Remplace l'ancien modèle Shipment (app shipments, legacy).

Modèles :
- Carrier            : transporteur (La Poste, DHL, ...)
- ShippingZone       : zone géographique (FR, BE, ...)
- ShippingMethod     : méthode (flat / au poids) pour un carrier + une zone
- Shipment           : expédition (peut grouper plusieurs suborders / vendeurs)
- ShipmentItem       : article inclus dans une expédition
- TrackingEvent      : événement de suivi (scan, livraison, etc.)
"""
import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


def shipment_number():
    """Génère un numéro unique type SHP-2026-XXXXXXXX."""
    year = timezone.now().year
    return f"SHP-{year}-{uuid.uuid4().hex[:8].upper()}"


class Carrier(models.Model):
    """Transporteur (La Poste, Colissimo, DHL, ...)."""
    name = models.CharField(max_length=120)
    code = models.CharField(max_length=40, unique=True, help_text="Ex: colissimo, dhl")
    tracking_url_pattern = models.CharField(
        max_length=300, blank=True,
        help_text="Motif d'URL de suivi, ex: https://suivi.poste.fr/{tracking}",
    )
    logo = models.ImageField(upload_to="carriers/logos/", blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.code})"


class ShippingZone(models.Model):
    """Zone de livraison (pays / régions)."""
    name = models.CharField(max_length=120, help_text="Ex: France métropolitaine")
    countries = models.JSONField(
        default=list,
        help_text='Codes ISO pays, ex: ["FR", "BE", "LU"]',
    )
    regions = models.JSONField(
        default=list, blank=True,
        help_text='Régions / départements optionnels',
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ShippingMethod(models.Model):
    """Méthode d'expédition (carrier + zone + tarification)."""
    class PricingType(models.TextChoices):
        FLAT = "flat", "Prix fixe"
        WEIGHT = "weight", "Au poids"

    carrier = models.ForeignKey(Carrier, on_delete=models.CASCADE, related_name="methods")
    zone = models.ForeignKey(ShippingZone, on_delete=models.CASCADE, related_name="methods")
    name = models.CharField(max_length=200)

    pricing_type = models.CharField(
        max_length=20, choices=PricingType.choices, default=PricingType.FLAT,
    )
    flat_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    price_per_kg = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    min_weight_kg = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    max_weight_kg = models.DecimalField(max_digits=6, decimal_places=2, default=30)

    estimated_days_min = models.PositiveIntegerField(default=2)
    estimated_days_max = models.PositiveIntegerField(default=5)

    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["carrier__name", "name"]

    def __str__(self):
        return f"{self.name} — {self.carrier.code}"


class Shipment(models.Model):
    """Expédition. Peut contenir des articles de plusieurs sous-commandes."""
    class Status(models.TextChoices):
        PENDING = "a_preparer", "À préparer"
        PREPARING = "en_preparation", "En préparation"
        READY = "prete_a_expedier", "Prête à expédier"
        SHIPPED = "expediee", "Expédiée"
        IN_TRANSIT = "en_transit", "En transit"
        OUT_FOR_DELIVERY = "en_cours_de_livraison", "En cours de livraison"
        DELIVERED = "livree", "Livrée"
        FAILED = "echec_livraison", "Échec de livraison"
        RETURNING = "retour_en_cours", "Retour en cours"
        RETURNED = "retournee", "Retournée"

    number = models.CharField(max_length=40, unique=True, default=shipment_number, editable=False)
    order = models.ForeignKey(
        "orders.Order", on_delete=models.CASCADE, related_name="shipments",
    )

    carrier = models.ForeignKey(
        Carrier, on_delete=models.SET_NULL, null=True, blank=True, related_name="shipments",
    )
    shipping_method = models.ForeignKey(
        ShippingMethod, on_delete=models.SET_NULL, null=True, blank=True, related_name="shipments",
    )
    tracking_number = models.CharField(max_length=200, blank=True)
    tracking_url = models.URLField(blank=True)

    status = models.CharField(
        max_length=30, choices=Status.choices, default=Status.PENDING, db_index=True,
    )

    total_weight = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    shipping_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    shipped_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)

    notes = models.TextField(blank=True, help_text="Notes internes admin")

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="shipments_created",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["number"]),
            models.Index(fields=["-created_at"]),
        ]

    def __str__(self):
        return f"{self.number} ({self.get_status_display()})"

    @property
    def computed_tracking_url(self):
        """URL de suivi calculée depuis le motif du carrier."""
        if self.tracking_url:
            return self.tracking_url
        if self.carrier and self.carrier.tracking_url_pattern and self.tracking_number:
            return self.carrier.tracking_url_pattern.replace("{tracking}", self.tracking_number)
        return ""


class ShipmentItem(models.Model):
    """Ligne d'article incluse dans une expédition."""
    shipment = models.ForeignKey(Shipment, on_delete=models.CASCADE, related_name="items")
    order_item = models.ForeignKey(
        "orders.OrderItem", on_delete=models.CASCADE, related_name="shipment_items",
    )
    quantity = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.quantity}× {self.order_item.product_name} (shipment {self.shipment_id})"


class TrackingEvent(models.Model):
    """Événement de suivi d'une expédition."""
    shipment = models.ForeignKey(Shipment, on_delete=models.CASCADE, related_name="events")
    status = models.CharField(max_length=30, choices=Shipment.Status.choices)
    location = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    occurred_at = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-occurred_at"]

    def __str__(self):
        return f"{self.shipment.number} — {self.status} @ {self.occurred_at:%Y-%m-%d %H:%M}"