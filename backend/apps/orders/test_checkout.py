"""
Tests du checkout (create_order_from_cart + POST /api/orders/).
Couvre : création Order + SubOrders, totaux, stock, adresse, coupon.
Note : commission_total / seller_payout_total ne sont PAS calculés au checkout
(voir test_proofs_extended.py pour le calcul à l'acceptation de preuve).
"""
from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.cart.models import Cart, CartItem
from apps.orders.models import Order, OrderItem, OrderStatusHistory, SubOrder
from apps.orders.services import CheckoutError, create_order_from_cart
from apps.promotions.models import Coupon
from apps.stock.models import StockMovement


# =====================================================================
# Fixtures locales
# =====================================================================
@pytest.fixture
def cart_with_one_seller_item(client_user, product_seller):
    cart, _ = Cart.objects.get_or_create(user=client_user)
    variant = product_seller.variants.first()
    CartItem.objects.create(
        cart=cart, product=product_seller, variant=variant,
        quantity=2, measurements={"mode": "standard"},
    )
    return cart


@pytest.fixture
def cart_with_two_sellers(client_user, product_seller, product_platform):
    cart, _ = Cart.objects.get_or_create(user=client_user)
    CartItem.objects.create(
        cart=cart, product=product_seller,
        variant=product_seller.variants.first(),
        quantity=1, measurements={"mode": "standard"},
    )
    CartItem.objects.create(
        cart=cart, product=product_platform,
        variant=product_platform.variants.first(),
        quantity=3, measurements={"mode": "standard"},
    )
    return cart


# =====================================================================
# Tests du service create_order_from_cart
# =====================================================================
@pytest.mark.django_db
class TestCreateOrderFromCart:
    def test_creates_order_with_one_suborder(self, client_user, cart_with_one_seller_item, address_client):
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        assert order.user == client_user
        assert order.suborders.count() == 1
        assert order.items.count() == 1
        assert order.status == Order.Status.EN_ATTENTE_PAIEMENT

    def test_creates_two_suborders_for_two_sellers(self, client_user, cart_with_two_sellers, address_client):
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        # 1 vendeur + 1 plateforme => 2 SubOrders
        assert order.suborders.count() == 2
        seller_suborders = order.suborders.filter(seller__isnull=False)
        platform_suborders = order.suborders.filter(seller__isnull=True)
        assert seller_suborders.count() == 1
        assert platform_suborders.count() == 1

    def test_suborder_number_format(self, client_user, cart_with_one_seller_item, address_client):
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        sub = order.suborders.first()
        assert sub.number.startswith(order.number)
        assert "-S" in sub.number or "-SPLAT" in sub.number

    def test_subtotal_computed(self, client_user, cart_with_one_seller_item, address_client):
        # product_seller: 50.00 × 2 = 100.00
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        assert order.subtotal == Decimal("100.00")
        assert order.suborders.first().subtotal == Decimal("100.00")

    def test_total_includes_shipping(self, client_user, cart_with_one_seller_item, address_client):
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        # total = subtotal - discount + shipping
        expected = order.subtotal - order.discount_total + order.shipping_cost
        assert order.total == expected

    def test_measurements_snapshot_frozen(self, client_user, product_custom_measures, address_client):
        cart, _ = Cart.objects.get_or_create(user=client_user)
        CartItem.objects.create(
            cart=cart, product=product_custom_measures,
            variant=product_custom_measures.variants.first(),
            quantity=1,
            measurements={
                "mode": "custom", "height_cm": 170, "chest_cm": 90,
                "waist_cm": 75, "hips_cm": 95,
            },
        )
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        item = order.items.first()
        assert item.measurements_snapshot["height_cm"] == 170
        assert item.measurements_snapshot["chest_cm"] == 90
        assert item.measurements_text  # non-vide
        assert "Hauteur" in item.measurements_text

    def test_address_snapshot_frozen(self, client_user, cart_with_one_seller_item, address_client):
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        snap = order.shipping_address_snapshot
        assert snap["full_name"] == "Client Test"
        assert snap["city"] == "Djibouti"
        assert snap["country"] == "Djibouti"

    def test_cart_emptied_after_checkout(self, client_user, cart_with_one_seller_item, address_client):
        assert cart_with_one_seller_item.items.count() == 1
        create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        cart_with_one_seller_item.refresh_from_db()
        assert cart_with_one_seller_item.items.count() == 0

    def test_stock_decremented(self, client_user, cart_with_one_seller_item, address_client, product_seller):
        variant = product_seller.variants.first()
        assert variant.stock == 10
        create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        variant.refresh_from_db()
        assert variant.stock == 8  # -2 (quantité)

    def test_stock_movement_created(self, client_user, cart_with_one_seller_item, address_client, product_seller):
        create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        variant = product_seller.variants.first()
        moves = StockMovement.objects.filter(variant=variant)
        assert moves.count() == 1
        assert moves.first().delta == -2

    def test_status_history_created_on_checkout(self, client_user, cart_with_one_seller_item, address_client):
        """Le checkout ne crée pas d'historique (statut initial posé par défaut) —
        vérification que OrderStatusHistory reste vide."""
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        # L'historique n'est créé que lors d'un changement de statut (set_status)
        # À la création, set_status() n'est pas appelé → pas d'entrée.
        assert order.status_history.count() == 0

    def test_payment_created(self, client_user, cart_with_one_seller_item, address_client):
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        assert hasattr(order, "payment")
        assert order.payment.amount == order.total

    def test_empty_cart_raises(self, client_user, db):
        with pytest.raises(CheckoutError, match="vide"):
            create_order_from_cart(
                user=client_user,
                validated_data={"shipping_address": {
                    "full_name": "X", "phone": "+253...", "line1": "rue",
                    "city": "Djibouti", "country": "Djibouti",
                }},
            )

    def test_no_address_raises(self, client_user, cart_with_one_seller_item):
        with pytest.raises(CheckoutError, match="address_id|shipping_address"):
            create_order_from_cart(user=client_user, validated_data={})

    def test_inline_shipping_address_works(self, client_user, cart_with_one_seller_item):
        order = create_order_from_cart(
            user=client_user,
            validated_data={"shipping_address": {
                "full_name": "Jean Dupont", "phone": "+25377000001",
                "line1": "5 avenue X", "city": "Djibouti", "country": "Djibouti",
            }},
        )
        assert order.shipping_address_snapshot["full_name"] == "Jean Dupont"

    def test_inline_shipping_missing_fields_raises(self, client_user, cart_with_one_seller_item):
        with pytest.raises(CheckoutError, match="incomplète"):
            create_order_from_cart(
                user=client_user,
                validated_data={"shipping_address": {"full_name": "X"}},
            )


# =====================================================================
# Tests du coupon
# =====================================================================
@pytest.mark.django_db
class TestCheckoutCoupon:
    @pytest.fixture
    def coupon_percent(self, db):
        return Coupon.objects.create(
            code="TEST10",
            discount_type=Coupon.DiscountType.PERCENT,
            discount_value=Decimal("10"),
            is_active=True,
        )

    def test_coupon_percent_applied(self, client_user, cart_with_one_seller_item, address_client, coupon_percent):
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk, "coupon_code": "TEST10"},
        )
        # 10% de 100.00 = 10.00
        assert order.discount_total == Decimal("10.00")
        assert order.coupon == coupon_percent

    def test_coupon_used_count_incremented(self, client_user, cart_with_one_seller_item, address_client, coupon_percent):
        create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk, "coupon_code": "TEST10"},
        )
        coupon_percent.refresh_from_db()
        assert coupon_percent.used_count == 1

    def test_coupon_unknown_raises(self, client_user, cart_with_one_seller_item, address_client):
        with pytest.raises(CheckoutError, match="invalide"):
            create_order_from_cart(
                user=client_user,
                validated_data={"address_id": address_client.pk, "coupon_code": "NOPE"},
            )

    def test_coupon_expired_raises(self, client_user, cart_with_one_seller_item, address_client):
        from django.utils import timezone
        from datetime import timedelta
        Coupon.objects.create(
            code="OLD", discount_type=Coupon.DiscountType.PERCENT,
            discount_value=Decimal("10"), is_active=True,
            valid_until=timezone.now() - timedelta(days=1),
        )
        with pytest.raises(CheckoutError, match="invalide|expir"):
            create_order_from_cart(
                user=client_user,
                validated_data={"address_id": address_client.pk, "coupon_code": "OLD"},
            )


# =====================================================================
# Tests de l'endpoint POST /api/orders/
# =====================================================================
@pytest.mark.django_db
class TestCheckoutEndpoint:
    def test_endpoint_returns_201(self, auth_client, client_user, cart_with_one_seller_item, address_client):
        r = auth_client.post(
            "/api/orders/",
            {"address_id": address_client.pk},
            format="json",
        )
        assert r.status_code == 201
        assert "number" in r.data
        assert r.data["subtotal"] == "100.00"

    def test_endpoint_anonymous_401(self, api_client, db):
        r = api_client.post("/api/orders/", {}, format="json")
        assert r.status_code == 401

    def test_endpoint_empty_cart_400(self, auth_client, address_client):
        r = auth_client.post(
            "/api/orders/",
            {"address_id": address_client.pk},
            format="json",
        )
        assert r.status_code == 400
        assert "vide" in str(r.data).lower()

    def test_endpoint_unknown_address_400(self, auth_client, cart_with_one_seller_item):
        r = auth_client.post(
            "/api/orders/",
            {"address_id": 99999},
            format="json",
        )
        assert r.status_code == 400
