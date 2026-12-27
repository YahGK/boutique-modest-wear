# apps/orders/models.py
"""
Commandes, sous-commandes (par vendeur) et articles.
- Order : entête client (1 commande globale)
- SubOrder : regroupement par vendeur (1 par vendeur + 1 pour la plateforme)
- OrderItem : ligne de commande avec SNAPSHOT FIGÉ des mesures
- OrderStatusHistory : historique des transitions
"""
import logging
import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone

logger = logging.getLogger(__name__)


def generate_order_number():
    return f"ORD-{timezone.now().year}-{uuid.uuid4().hex[:8].upper()}"


class Order(models.Model):
    class Status(models.TextChoices):
        EN_ATTENTE_PAIEMENT = "en_attente_paiement", "En attente de paiement"
        PREUVE_ENVOYEE = "preuve_envoyee", "Preuve envoyée"
        PAIEMENT_VERIFIE = "paiement_verifie", "Paiement vérifié"
        EN_PREPARATION = "en_preparation", "En préparation"
        EXPEDIEE = "expediee", "Expédiée"
        LIVREE = "livree", "Livrée"
        ANNULEE = "annulee", "Annulée"
        REMBOURSEE = "remboursee", "Remboursée"

    number = models.CharField(max_length=32, unique=True, default=generate_order_number,
                              editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders"
    )
    status = models.CharField(max_length=24, choices=Status.choices,
                              default=Status.EN_ATTENTE_PAIEMENT)
    currency = models.CharField(max_length=3, default="EUR")

    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount_total = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    shipping_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    shipping_address_snapshot = models.JSONField(default=dict)
    billing_address_snapshot = models.JSONField(default=dict, blank=True)

    coupon = models.ForeignKey(
        "promotions.Coupon", on_delete=models.SET_NULL, null=True, blank=True
    )
    internal_note = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    shipped_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    archived_at = models.DateTimeField(null=True, blank=True, db_index=True,
                                        help_text="Date d'archivage automatique (payee + livree)")
    archive_expires_at = models.DateTimeField(null=True, blank=True, db_index=True,
                                              help_text="Date d'expiration de conservation (6 mois)")

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["status"]), models.Index(fields=["-created_at"])]
        verbose_name = "Commande"
        verbose_name_plural = "Commandes"

    def __str__(self):
        return f"{self.number} — {self.user.email} — {self.get_status_display()}"

    def set_status(self, new_status, *, by_user=None, note=""):
        if new_status == self.status:
            return
        previous = self.status
        self.status = new_status
        self.save(update_fields=["status", "updated_at"])
        OrderStatusHistory.objects.create(
            order=self, from_status=previous, to_status=new_status,
            changed_by=by_user, note=note,
        )
        # Auto-move payout a la livraison (centralise ici, plus dans la vue admin)
        if new_status == self.Status.LIVREE and previous != self.Status.LIVREE:
            self._release_pending_to_available(by_user=by_user)
            # Archive automatique (payee + livree)
            self.try_archive()

    def _release_pending_to_available(self, *, by_user=None):
        """Deplace pending -> available pour les sous-commandes de cette commande."""
        from apps.payouts.services import move_pending_to_available
        for sub in self.suborders.filter(
            seller__isnull=False, seller_payout_total__gt=0
        ):
            try:
                move_pending_to_available(
                    sub.seller, sub.seller_payout_total,
                    order=self, suborder=sub,
                    note=f"Commande {self.number} livree",
                )
            except Exception:
                logger.exception("Auto-move payout echoue pour SubOrder %s", sub.number)


    def try_archive(self):
        """Archive automatiquement la commande si payee + livree.
        Idempotent. Retourne True si nouvellement archivee."""
        if self.archived_at:
            return False
        if self.status != self.Status.LIVREE:
            return False
        if not self.paid_at:
            return False
        from datetime import timedelta
        now = timezone.now()
        self.archived_at = now
        self.archive_expires_at = now + timedelta(days=180)
        self.save(update_fields=["archived_at", "archive_expires_at", "updated_at"])
        return True


class SubOrder(models.Model):
    class Status(models.TextChoices):
        EN_ATTENTE = "en_attente", "En attente"
        EN_PREPARATION = "en_preparation", "En préparation"
        EXPEDIEE = "expediee", "Expédiée"
        LIVREE = "livree", "Livrée"
        ANNULEE = "annulee", "Annulée"
        REMBOURSEE = "remboursee", "Remboursée"

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="suborders")
    seller = models.ForeignKey(
        "sellers.SellerProfile",
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="suborders",
        help_text="null = produits plateforme",
    )
    number = models.CharField(max_length=50, unique=True, editable=False)
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.EN_ATTENTE)

    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    discount_total = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    shipping_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    commission_total = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    seller_payout_total = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["id"]

    def save(self, *args, **kwargs):
        if not self.number:
            seller_part = f"S{self.seller_id}" if self.seller_id else "SPLAT"
            self.number = f"{self.order.number}-{seller_part}"
        super().save(*args, **kwargs)

    def __str__(self):
        seller_name = self.seller.commercial_name if self.seller else "Plateforme"
        return f"{self.number} ({seller_name})"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    suborder = models.ForeignKey(
        SubOrder, on_delete=models.CASCADE, related_name="items",
        null=True, blank=True,
    )

    product = models.ForeignKey("products.Product", on_delete=models.PROTECT, related_name="order_items")
    variant = models.ForeignKey(
        "products.ProductVariant", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="order_items"
    )

    product_name = models.CharField(max_length=200)
    variant_label = models.CharField(max_length=120, blank=True)
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    line_total = models.DecimalField(max_digits=10, decimal_places=2)

    measurements_snapshot = models.JSONField(default=dict, blank=True)
    measurements_text = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.quantity} × {self.product_name} ({self.variant_label})"


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_history")
    from_status = models.CharField(max_length=24, choices=Order.Status.choices)
    to_status = models.CharField(max_length=24, choices=Order.Status.choices)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="order_status_changes"
    )
    note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.order.number} : {self.from_status} → {self.to_status}"
