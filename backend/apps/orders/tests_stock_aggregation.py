from decimal import Decimal
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.cart.models import Cart, CartItem
from apps.products.models import Product, ProductVariant, Size, Color
from apps.sellers.models import SellerProfile


class StockAggregationTest(TestCase):
    def test_two_cart_lines_same_variant_exceed_stock(self):
        User = get_user_model()
        seller_user = User.objects.create_user(email="s@boutique.test", password="Test123!Pass")
        seller = SellerProfile.objects.create(
            user=seller_user, commercial_name="Test Shop", manager_name="T",
            email="s@boutique.test", phone="+253", country="DJ", city="Djibouti", address="Rue",
        )
        size = Size.objects.create(name="M", size_type="adulte")
        color = Color.objects.create(name="Noir")
        product = Product.objects.create(
            name="Produit Stock", genre=Product.Genre.FEMME, seller=seller,
            base_price=Decimal("100.00"),
            moderation_status=Product.ModerationStatus.APPROVED, is_active=True,
        )
        variant = ProductVariant.objects.create(product=product, size=size, color=color, stock=3, is_active=True)

        customer = User.objects.create_user(email="c@boutique.test", password="Test123!Pass")
        cart = Cart.objects.create(user=customer)
        # 2 lignes du meme variant, mesures differentes, total 4 > stock 3
        CartItem.objects.create(cart=cart, product=product, variant=variant, quantity=2,
                                 measurements={"mode": "custom", "height_cm": 170})
        CartItem.objects.create(cart=cart, product=product, variant=variant, quantity=2,
                                 measurements={"mode": "custom", "height_cm": 180})

        client = APIClient()
        client.force_authenticate(user=customer)
        r = client.post("/api/orders/", {
            "shipping_address": {
                "full_name": "Test", "phone": "+253", "line1": "Rue",
                "city": "Djibouti", "country": "Djibouti",
            },
        }, format="json")
        self.assertEqual(r.status_code, 400, r.content[:300])
        self.assertIn("Stock insuffisant", str(r.content))
