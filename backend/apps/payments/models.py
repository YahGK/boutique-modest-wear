# apps/payments/models.py
"""
Paiement par preuve manuelle :
- Payment : entete du paiement (methode, montant) lie 1-1 a la commande
- PaymentProof : fichier justificatif depose par le client, avec 3 etats.
  Le fichier est stocke dans media/payment_proofs/ (dossier distinct de products/).
  L'acces a ce dossier sera protege par un endpoint authentifie a l'Etape 2C.
"""
import uuid
from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models
from django.utils import timezone


def payment_method_logo_path(instance, filename):
    """media/payment_methods/<code>/<uuid>.<ext>"""
    ext = filename.rsplit(".", 1)[-1].lower()
    code = instance.code or "unknown"
    return f"payment_methods/{code}/{uuid.uuid4().hex}.{ext}"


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
    note = models.TextField(blank=True, help_text="Instructions / reference de paiement")
    created_at = models.DateTimeField(auto_now_add=True)

    payment_method = models.ForeignKey(
        "PaymentMethod",
        on_delete=models.PROTECT,
        null=True, blank=True,
        related_name="payments",
        help_text="Methode de paiement choisie (nouveau systeme).",
    )
    payment_method_name_snapshot = models.CharField(max_length=100, blank=True)
    payment_method_details_snapshot = models.TextField(blank=True)
    payment_method_instructions_snapshot = models.TextField(blank=True)
    payment_method_account_number_snapshot = models.CharField(max_length=120, blank=True)
    payment_method_account_name_snapshot = models.CharField(max_length=200, blank=True)

    def __str__(self):
        return f"Paiement {self.order.number} ({self.get_method_display()})"


class PaymentMethod(models.Model):
    """Methode de paiement manuelle, rattachee a une boutique.

    Chaque boutique (SellerStore) a ses propres methodes. Le champ store=None
    est reserve aux methodes legacy (creees avant la refonte).
    """
    store = models.ForeignKey(
        "stores.SellerStore",
        on_delete=models.CASCADE,
        null=True, blank=True,
        related_name="payment_methods",
        help_text="Boutique proprietaire (null = methode legacy globale)",
    )
    name = models.CharField(max_length=100)
    code = models.SlugField(max_length=50)
    logo = models.ImageField(upload_to=payment_method_logo_path, blank=True, null=True)
    description = models.TextField(blank=True)
    instructions = models.TextField(blank=True)
    payment_details = models.TextField(
        blank=True,
        help_text="Numero commercial / IBAN / coordonnees ou envoyer l'argent. Visible par le client.",
    )
    legacy_method = models.CharField(
        max_length=20, default="autre",
        help_text="Mapping vers Payment.method (legacy : virement / mobile_money / autre).",
    )
    account_number = models.CharField(max_length=120, blank=True, help_text="Numero commercial / IBAN / telephone a afficher au client")
    account_name = models.CharField(max_length=200, blank=True, help_text="Nom du beneficiaire a afficher au client")
    is_active = models.BooleanField(default=True)
    display_order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["display_order", "name"]
        verbose_name = "Methode de paiement"
        verbose_name_plural = "Methodes de paiement"
        constraints = [
            models.UniqueConstraint(
                fields=["store", "code"],
                name="uniq_payment_method_code_per_store",
            ),
            models.UniqueConstraint(
                fields=["store", "name"],
                name="uniq_payment_method_name_per_store",
            ),
        ]

    def __str__(self):
        store_label = self.store.slug if self.store_id else "legacy"
        return f"{self.name} ({self.code}) @ {store_label}"


class PaymentProof(models.Model):
    """
    Preuve de paiement envoyee par le client (capture, photo, PDF...).
    Le client peut en envoyer plusieurs successives ; la derniere est consideree
    comme la preuve active. Les anciennes preuves restent consultables pour audit.
    """

    class Status(models.TextChoices):
        EN_ATTENTE = "en_attente", "En attente de verification"
        ACCEPTE = "accepte", "Paiement accepte"
        REFUSE = "refuse", "Paiement refuse"

    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name="proofs")
    file = models.FileField(
        upload_to=payment_proof_path,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp", "pdf"])],
    )
    note = models.TextField(blank=True, help_text="Note laissee par le client")

    status = models.CharField(max_length=16, choices=Status.choices, default=Status.EN_ATTENTE)
    rejection_reason = models.TextField(
        blank=True, help_text="Obligatoire si status = refuse"
    )

    uploaded_at = models.DateTimeField(auto_now_add=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    archived_at = models.DateTimeField(null=True, blank=True, db_index=True,
                                        help_text="Archive par l'admin")
    archive_expires_at = models.DateTimeField(null=True, blank=True, db_index=True,
                                              help_text="Expiration de conservation (180j)")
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

    def try_archive(self):
        """Archive la preuve (masque de la liste active). Idempotent."""
        if self.archived_at:
            return False
        from datetime import timedelta
        now = timezone.now()
        self.archived_at = now
        self.archive_expires_at = now + timedelta(days=180)
        self.save(update_fields=["archived_at", "archive_expires_at"])
        return True

    def restore_from_archive(self):
        """Restaure la preuve dans la liste active."""
        if not self.archived_at:
            return False
        self.archived_at = None
        self.archive_expires_at = None
        self.save(update_fields=["archived_at", "archive_expires_at"])
        return True