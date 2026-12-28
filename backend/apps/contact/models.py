# apps/contact/models.py
from django.conf import settings
from django.db import models


class ContactMessage(models.Model):
    class Status(models.TextChoices):
        NOUVEAU = "nouveau", "Nouveau"
        EN_COURS = "en_cours", "En cours"
        REPONDU = "repondu", "Répondu"
        FERME = "ferme", "Fermé"

    name = models.CharField(max_length=200)
    email = models.EmailField()
    phone = models.CharField(max_length=30, blank=True)
    subject = models.CharField(max_length=200)
    message = models.TextField()

    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NOUVEAU)
    reply_body = models.TextField(blank=True)
    replied_at = models.DateTimeField(null=True, blank=True)
    replied_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="contact_replies"
    )

    created_at = models.DateTimeField(auto_now_add=True)

    store = models.ForeignKey("stores.SellerStore", on_delete=models.SET_NULL, null=True, blank=True, related_name="contact_messages", help_text="Boutique concernee (optionnel)")

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"[{self.get_status_display()}] {self.subject} — {self.email}"


class Claim(models.Model):
    """Réclamation liée ou non à une commande."""
    class Status(models.TextChoices):
        OUVERTE = "ouverte", "Ouverte"
        EN_COURS = "en_cours", "En cours"
        RESOLUE = "resolue", "Résolue"
        REJETEE = "rejetee", "Rejetée"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="claims"
    )
    order = models.ForeignKey(
        "orders.Order", on_delete=models.SET_NULL, null=True, blank=True,
        related_name="claims"
    )
    subject = models.CharField(max_length=200)
    description = models.TextField()

    status = models.CharField(max_length=16, choices=Status.choices, default=Status.OUVERTE)
    resolution = models.TextField(blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="claims_resolved"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Réclamation #{self.pk} — {self.subject}"