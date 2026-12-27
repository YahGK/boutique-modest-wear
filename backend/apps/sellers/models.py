"""
Candidatures vendeurs, profils vendeurs validés et documents justificatifs.

Cycle de vie d'une candidature :
  pending → in_review → approved / rejected
  approved → peut devenir suspended

Un SellerProfile n'est créé QUE quand une SellerApplication est approved
(via le service d'approbation qui sera codé dans une étape ultérieure).
"""
import uuid
from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models
from django.utils import timezone


def seller_logo_path(instance, filename):
    ext = filename.rsplit(".", 1)[-1].lower()
    return f"sellers/logos/{uuid.uuid4().hex}.{ext}"


def seller_cover_path(instance, filename):
    ext = filename.rsplit(".", 1)[-1].lower()
    return f"sellers/covers/{uuid.uuid4().hex}.{ext}"


def seller_document_path(instance, filename):
    """media/seller_documents/user_<id>/<uuid>.<ext>"""
    ext = filename.rsplit(".", 1)[-1].lower()
    return f"seller_documents/user_{instance.user_id}/{uuid.uuid4().hex}.{ext}"


class SellerApplication(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "En attente"
        IN_REVIEW = "in_review", "En cours d'examen"
        APPROVED = "approved", "Approuvée"
        REJECTED = "rejected", "Refusée"
        SUSPENDED = "suspended", "Suspendue"

    applicant = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="seller_applications",
        help_text="Utilisateur existant qui soumet la candidature (optionnel)",
    )

    manager_name = models.CharField(max_length=200, help_text="Nom du responsable")
    commercial_name = models.CharField(max_length=200, help_text="Nom commercial")
    email = models.EmailField()
    phone = models.CharField(max_length=30)
    country = models.CharField(max_length=100)
    city = models.CharField(max_length=100)
    address = models.TextField()
    activity_description = models.TextField()

    logo = models.ImageField(upload_to=seller_logo_path, blank=True, null=True)
    cover_image = models.ImageField(upload_to=seller_cover_path, blank=True, null=True)

    desired_categories = models.ManyToManyField(
        "products.Category", blank=True, related_name="seller_applications",
        help_text="Catégories que le vendeur souhaite proposer",
    )

    status = models.CharField(max_length=20, choices=Status.choices,
                              default=Status.PENDING, db_index=True)
    terms_accepted = models.BooleanField(
        default=True,
        help_text="CGU acceptees avant l'envoi de la candidature (audit)",
    )
    rejection_reason = models.TextField(blank=True)
    internal_note = models.TextField(blank=True, help_text="Note interne admin")

    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="seller_applications_reviewed",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["-created_at"]),
        ]

    def __str__(self):
        return f"{self.commercial_name} ({self.get_status_display()})"


class SellerProfile(models.Model):
    """
    Profil vendeur validé. 1:1 avec User (role=VENDEUR).
    Créé automatiquement quand une SellerApplication est approved.
    """
    class Status(models.TextChoices):
        ACTIVE = "active", "Actif"
        SUSPENDED = "suspended", "Suspendu"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name="seller_profile",
    )
    application = models.OneToOneField(
        SellerApplication, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="seller_profile_created",
    )

    commercial_name = models.CharField(max_length=200)
    manager_name = models.CharField(max_length=200)
    email = models.EmailField()
    phone = models.CharField(max_length=30)
    country = models.CharField(max_length=100)
    city = models.CharField(max_length=100)
    address = models.TextField()
    description = models.TextField(blank=True)

    status = models.CharField(max_length=20, choices=Status.choices,
                              default=Status.ACTIVE)
    suspended_at = models.DateTimeField(null=True, blank=True)
    suspension_reason = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.commercial_name} ({self.user.email})"


class SellerDocument(models.Model):
    """
    Documents justificatifs (Kbis, pièce d'identité...).
    Dossier `media/seller_documents/` PROTÉGÉ — accès authentifié uniquement.
    """
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name="seller_documents",
    )
    application = models.ForeignKey(
        SellerApplication, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="documents",
    )
    file = models.FileField(
        upload_to=seller_document_path,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp", "pdf"])],
    )
    label = models.CharField(max_length=200, blank=True,
                             help_text="Ex: Kbis, Pièce d'identité")
    note = models.TextField(blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at"]

    def __str__(self):
        return f"Doc {self.pk} — {self.label or self.file.name}"
