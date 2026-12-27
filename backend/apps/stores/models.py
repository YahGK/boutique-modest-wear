"""

Boutique publique d'un vendeur. 1:1 avec SellerProfile.

"""

import uuid

from django.db import models

from django.utils.text import slugify





def store_logo_path(instance, filename):

    ext = filename.rsplit(".", 1)[-1].lower()

    return f"stores/logos/{uuid.uuid4().hex}.{ext}"





def store_cover_path(instance, filename):

    ext = filename.rsplit(".", 1)[-1].lower()

    return f"stores/covers/{uuid.uuid4().hex}.{ext}"





class SellerStore(models.Model):

    seller = models.OneToOneField(

        "sellers.SellerProfile", on_delete=models.CASCADE,

        related_name="store",

    )

    slug = models.SlugField(max_length=200, unique=True, blank=True)

    name = models.CharField(max_length=200)

    description = models.TextField(blank=True)

    logo = models.ImageField(upload_to=store_logo_path, blank=True, null=True)

    cover_image = models.ImageField(upload_to=store_cover_path, blank=True, null=True)

    categories = models.ManyToManyField(

        "products.Category", blank=True, related_name="stores",

    )

    is_active = models.BooleanField(default=True)

    suspension_reason = models.TextField(blank=True)

    suspended_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)



    is_featured_store = models.BooleanField(default=False, help_text="Mise en avant manuelle par admin (TOP 4)")

    class Meta:

        ordering = ["name"]

        indexes = [models.Index(fields=["slug"])]



    def save(self, *args, **kwargs):

        if not self.slug:

            self.slug = slugify(self.name)[:200] or f"boutique-{self.seller.pk}"

            base = self.slug

            i = 1

            while SellerStore.objects.filter(slug=self.slug).exclude(pk=self.pk).exists():

                self.slug = f"{base}-{i}"

                i += 1

        super().save(*args, **kwargs)



    def __str__(self):

        return f"{self.name} ({self.seller.commercial_name})"

