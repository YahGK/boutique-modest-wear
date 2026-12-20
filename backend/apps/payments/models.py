# apps/payments/models.py
"""
Paiement par preuve manuelle :
- Payment : entête du paiement (méthode, montant) lié 1-1 à la commande
- PaymentProof : fichier justificatif déposé par le client, avec 3 états.
  Le fichier est stocké dans media/payment_proofs/ (dossier distinct de products/).
  L'accès à ce dossier sera protégé par un endpoint authentifié à l'Étape 2C.
"""
import uuid
from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models
from django.utils import timezone


def payment_proof_path(instance, filename):
    """media/payment_proofs/order_<id>/<uuid>.<ext>"""
    ext = filename.rsplit(".", 1)[-1].lower()
    order_id = instance.payment.order_id
    return f"payment_proofs/order_{order_id}/{uuid.uuid4().hex}.{ext}"


class Payment(models.Model):
    class Method(models.TextChoices):
        VIREMENT = "virement", "Virement bancaire"
        MOBILE_MONEY = "mobile_money", "Mobile Money"
        AUTRE = "autre", "Autre"

    order = models.OneToOneField(
        "orders.Order", on_delete=models.CASCADE, related_name="payment"
    )
    method = models.CharField(max_length=20, choices=Method.choices, default=Method.VIREMENT)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    note = models.TextField(blank=True, help_text="Instructions / référence de paiement")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Paiement {self.order.number} ({self.get_method_display()})"


class PaymentProof(models.Model):
    """
    Preuve de paiement envoyée par le client (capture, photo, PDF...).
    Le client peut en envoyer plusieurs successives ; la dernière est considérée
    comme la preuve active. Les anciennes preuves restent consultables pour audit.
    """

    class Status(models.TextChoices):
        EN_ATTENTE = "en_attente", "En attente de vérification"
        ACCEPTE = "accepte", "Paiement accepté"
        REFUSE = "refuse", "Paiement refusé"

    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name="proofs")
    file = models.FileField(
        upload_to=payment_proof_path,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp", "pdf"])],
    )
    note = models.TextField(blank=True, help_text="Note laissée par le client")

    status = models.CharField(max_length=16, choices=Status.choices, default=Status.EN_ATTENTE)
    rejection_reason = models.TextField(
        blank=True, help_text="Obligatoire si status = refusé"
    )

    uploaded_at = models.DateTimeField(auto_now_add=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="payment_proofs_verified"
    )

    class Meta:
        ordering = ["-uploaded_at"]

    def __str__(self):
        return f"Preuve {self.pk} ({self.get_status_display()})"

    def clean(self):
        from django.core.exceptions import ValidationError
        if self.status == self.Status.REFUSE and not self.rejection_reason.strip():
            raise ValidationError(
                {"rejection_reason": "Un motif est obligatoire pour refuser une preuve."}
            )

    def accept(self, *, by_user, note=""):
        self.status = self.Status.ACCEPTE
        self.verified_at = timezone.now()
        self.verified_by = by_user
        self.rejection_reason = ""
        self.save()

    def refuse(self, *, by_user, reason):
        if not reason.strip():
            raise ValueError("Un motif de refus est obligatoire.")
        self.status = self.Status.REFUSE
        self.verified_at = timezone.now()
        self.verified_by = by_user
        self.rejection_reason = reason.strip()
        self.save()