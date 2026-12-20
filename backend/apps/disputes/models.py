"""
App disputes — litiges, messages, demandes de retour.
Cahier §16 : le client signale (non conforme, manquant, endommagé, retard,
colis non reçu, retour, remboursement), l'admin instruit et peut rembourser.
Le remboursement impacte commission + balance vendeur (voir services.py).
"""
from django.conf import settings
from django.db import models
from django.utils import timezone


class Dispute(models.Model):
    """Un litige ouvert par un client sur une commande / sous-commande / article."""

    class Type(models.TextChoices):
        NON_CONFORME = "non_conforme", "Produit non conforme"
        MANQUANT = "manquant", "Produit manquant"
        ENDOMMAGE = "endommage", "Produit endommage"
        RETARD = "retard", "Retard de livraison"
        COLIS_NON_RECU = "colis_non_recu", "Colis non recu"
        RETOUR = "retour", "Demande de retour"
        REMBOURSEMENT = "remboursement", "Demande de remboursement"
        AUTRE = "autre", "Autre"

    class Status(models.TextChoices):
        OUVERTE = "ouverte", "Ouverte"
        EN_COURS = "en_cours", "En cours"
        RESOLUE = "resolue", "Resolue"
        REJETEE = "rejetee", "Rejetee"

    class Resolution(models.TextChoices):
        REMBOURSEMENT_TOTAL = "remboursement_total", "Remboursement total"
        REMBOURSEMENT_PARTIEL = "remboursement_partiel", "Remboursement partiel"
        REMPLACEMENT = "remplacement", "Remplacement"
        REJET = "rejet", "Rejet"
        AUTRE = "autre", "Autre"

    # Cible du litige
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name="disputes", help_text="Client qui a ouvert le litige",
    )
    order = models.ForeignKey(
        "orders.Order", on_delete=models.CASCADE, related_name="disputes",
    )
    suborder = models.ForeignKey(
        "orders.SubOrder", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="disputes",
    )
    order_item = models.ForeignKey(
        "orders.OrderItem", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="disputes",
    )

    # Contenu
    type = models.CharField(max_length=30, choices=Type.choices)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OUVERTE, db_index=True,
    )
    subject = models.CharField(max_length=200)
    description = models.TextField()

    # Resolution
    resolution = models.CharField(max_length=30, choices=Resolution.choices, blank=True)
    resolution_note = models.TextField(blank=True)
    refund_amount = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        help_text="Montant rembourse au client (si applicable)",
    )

    resolved_at = models.DateTimeField(null=True, blank=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="disputes_resolved",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["-created_at"]),
            models.Index(fields=["user"]),
        ]

    def __str__(self):
        return f"Litige #{self.pk} — {self.subject} ({self.get_status_display()})"

    def mark_resolved(self, *, resolution, note, refund_amount=None, by_user=None):
        self.status = self.Status.RESOLUE
        self.resolution = resolution
        self.resolution_note = note
        if refund_amount is not None:
            self.refund_amount = refund_amount
        self.resolved_at = timezone.now()
        self.resolved_by = by_user
        self.save(update_fields=[
            "status", "resolution", "resolution_note",
            "refund_amount", "resolved_at", "resolved_by", "updated_at",
        ])


class DisputeMessage(models.Model):
    """Message echangé dans un litige (client <-> admin)."""
    dispute = models.ForeignKey(Dispute, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name="dispute_messages",
    )
    message = models.TextField()
    is_admin = models.BooleanField(
        default=False, help_text="True si envoye par un admin/manager",
    )
    attachment = models.FileField(
        upload_to="disputes/attachments/", blank=True, null=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"Msg #{self.pk} du litige #{self.dispute_id}"


class ReturnRequest(models.Model):
    """Demande de retour d'un article."""
    class Status(models.TextChoices):
        DEMANDEE = "demandee", "Demandee"
        APPROUVEE = "approuvee", "Approuvee"
        REFUSEE = "refusee", "Refusee"
        RECUE = "recue", "Recue"
        REMBOURSEE = "remboursee", "Remboursee"

    dispute = models.ForeignKey(
        Dispute, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="return_requests",
    )
    order_item = models.ForeignKey(
        "orders.OrderItem", on_delete=models.CASCADE, related_name="return_requests",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="return_requests",
    )
    reason = models.TextField()
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DEMANDEE, db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Retour #{self.pk} — item {self.order_item_id} ({self.get_status_display()})"