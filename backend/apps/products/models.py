# apps/products/models.py
"""
Catalogue + modération.
Un produit a un statut (draft/pending/in_review/approved/rejected/suspended/archived).
Produits sans vendeur (seller=null) = produits plateforme, approuvés par défaut.
"""
import uuid
from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models
from django.utils.text import slugify


def product_image_path(instance, filename):
    ext = filename.rsplit(".", 1)[-1].lower()
    return f"products/{instance.product.slug}/{uuid.uuid4().hex}.{ext}"


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="categories/", blank=True, null=True)
    parent = models.ForeignKey(
        "self", on_delete=models.SET_NULL, null=True, blank=True, related_name="children"
    )
    order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "name"]
        verbose_name = "Catégorie"
        verbose_name_plural = "Catégories"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Occasion(models.Model):
    name = models.CharField(max_length=50, unique=True)
    slug = models.SlugField(max_length=60, unique=True, blank=True)

    class Meta:
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Size(models.Model):
    class SizeType(models.TextChoices):
        ADULTE = "adulte", "Adulte"
        ENFANT = "enfant", "Enfant"
        UNIQUE = "unique", "Taille unique"

    name = models.CharField(max_length=20)
    size_type = models.CharField(max_length=10, choices=SizeType.choices, default=SizeType.ADULTE)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["order", "name"]
        constraints = [
            models.UniqueConstraint(fields=["name", "size_type"], name="unique_size_per_type")
        ]

    def __str__(self):
        return f"{self.name} ({self.get_size_type_display()})"


class Color(models.Model):
    name = models.CharField(max_length=50, unique=True)
    hex_code = models.CharField(max_length=7, blank=True, help_text="Ex: #1A1A1A")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Product(models.Model):
    class Genre(models.TextChoices):
        HOMME = "homme", "Homme"
        FEMME = "femme", "Femme"
        ENFANT = "enfant", "Enfant"
        MIXTE = "mixte", "Mixte"

    class Sleeve(models.TextChoices):
        COURTE = "courte", "Courte"
        LONGUE = "longue", "Longue"
        TROIS_QUARTS = "3/4", "3/4"
        SANS = "sans", "Sans manches"
        NA = "na", "Non applicable"

    class ModerationStatus(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        PENDING = "pending", "En attente de validation"
        IN_REVIEW = "in_review", "En cours d'examen"
        APPROVED = "approved", "Approuvé"
        REJECTED = "rejected", "Refusé"
        SUSPENDED = "suspended", "Suspendu"
        ARCHIVED = "archived", "Archivé"

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)
    short_description = models.CharField(max_length=300, blank=True)
    genre = models.CharField(max_length=10, choices=Genre.choices)

    seller = models.ForeignKey(
        "sellers.SellerProfile",
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="products",
        help_text="Vendeur propriétaire. null = produit plateforme.",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="products_created",
        help_text="Admin createur (null = vendeur ou seed plateforme).",
    )

    moderation_status = models.CharField(
        max_length=16,
        choices=ModerationStatus.choices,
        default=ModerationStatus.APPROVED,
        db_index=True,
    )
    rejection_reason = models.TextField(blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="products_approved",
    )

    categories = models.ManyToManyField(Category, related_name="products", blank=True)
    occasions = models.ManyToManyField(Occasion, related_name="products", blank=True)
    sleeve = models.CharField(max_length=10, choices=Sleeve.choices, default=Sleeve.NA)
    base_price = models.DecimalField(max_digits=10, decimal_places=2)
    promo_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    requires_measurements = models.BooleanField(default=False)
    is_child_size = models.BooleanField(default=False)
    child_age_min = models.PositiveSmallIntegerField(null=True, blank=True)
    child_age_max = models.PositiveSmallIntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["genre", "is_active"]),
            models.Index(fields=["moderation_status", "is_active"]),
            models.Index(fields=["-created_at"]),
        ]
        verbose_name = "Produit"
        verbose_name_plural = "Produits"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)[:200]
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} [{self.get_genre_display()}]"

    @property
    def effective_price(self):
        return self.promo_price if self.promo_price is not None else self.base_price

    @property
    def total_stock(self):
        return sum(v.stock for v in self.variants.filter(is_active=True))

    @property
    def is_published(self):
        return self.is_active and self.moderation_status == self.ModerationStatus.APPROVED


class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(
        upload_to=product_image_path,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp"])],
    )
    alt_text = models.CharField(max_length=200, blank=True)
    is_main = models.BooleanField(default=False)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["-is_main", "order", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["product"], condition=models.Q(is_main=True),
                name="one_main_image_per_product",
            )
        ]

    def __str__(self):
        return f"Image {self.pk} de {self.product.name}"


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="variants")
    size = models.ForeignKey(Size, on_delete=models.PROTECT, related_name="variants")
    color = models.ForeignKey(Color, on_delete=models.PROTECT, related_name="variants")
    sku = models.CharField(max_length=64, unique=True, blank=True)
    stock = models.PositiveIntegerField(default=0)
    price_override = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    is_active = models.BooleanField(default=True)
    variant_identity = models.CharField(max_length=128, unique=True, editable=False)

    class Meta:
        ordering = ["product", "size__order", "color__name"]
        indexes = [models.Index(fields=["product", "is_active"])]

    def save(self, *args, **kwargs):
        if not self.sku:
            raw = f"{self.product.slug}-{self.size.name}-{self.color.name}"
            self.sku = raw.replace(" ", "-").upper()[:64]
        self.variant_identity = f"{self.product_id}-{self.size_id}-{self.color_id}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.product.name} — {self.color.name} / {self.size.name}"

    @property
    def effective_price(self):
        return self.price_override if self.price_override is not None else self.product.effective_price


class ProductModerationHistory(models.Model):
    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, related_name="moderation_history"
    )
    from_status = models.CharField(max_length=16, choices=Product.ModerationStatus.choices)
    to_status = models.CharField(max_length=16, choices=Product.ModerationStatus.choices)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="product_moderation_changes",
    )
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Historique de modération"
        verbose_name_plural = "Historiques de modération"

    def __str__(self):
        return f"{self.product.name} : {self.from_status} → {self.to_status}"
