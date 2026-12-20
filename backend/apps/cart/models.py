# apps/cart/models.py
from django.conf import settings
from django.db import models
from django.utils import timezone


class Cart(models.Model):
    """Un panier par utilisateur, créé à la demande."""
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cart"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Panier de {self.user.email}"

    @property
    def subtotal(self):
        return sum(item.line_total for item in self.items.all())

    @property
    def total_items(self):
        return sum(item.quantity for item in self.items.all())


class CartItem(models.Model):
    """
    Ligne de panier. Les mesures saisies au moment de l'ajout sont stockées
    temporairement ici ; elles seront copiées dans OrderItem (snapshot) au checkout.
    """
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey("products.Product", on_delete=models.CASCADE)
    variant = models.ForeignKey(
        "products.ProductVariant", on_delete=models.CASCADE, null=True, blank=True
    )
    quantity = models.PositiveIntegerField(default=1)

    # Mesures saisies dans le formulaire obligatoire au moment de l'ajout
    measurements = models.JSONField(
        default=dict, blank=True,
        help_text="Mesures saisies au panier, ex: {height_cm: 170, chest_cm: 90, ...}"
    )

    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-added_at"]

    def __str__(self):
        return f"{self.quantity} × {self.product.name}"

    @property
    def unit_price(self):
        return self.variant.effective_price if self.variant else self.product.effective_price

    @property
    def line_total(self):
        return self.unit_price * self.quantity