"""
⭐ RÈGLE CRITIQUE #2 du cahier des charges :
"Modifier MeasurementProfile après commande → n'affecte jamais la commande."

Ces tests vérifient que le snapshot des mesures dans OrderItem est FIGÉ
au moment du checkout et n'est plus jamais altéré par les modifications
ultérieures du profil source.
"""
from decimal import Decimal

import pytest

from apps.accounts.models import MeasurementProfile
from apps.cart.models import Cart, CartItem
from apps.orders.models import OrderItem
from apps.orders.services import create_order_from_cart, format_measurements_text


# =====================================================================
# Fixtures
# =====================================================================
@pytest.fixture
def measurement_profile(client_user, db):
    return MeasurementProfile.objects.create(
        user=client_user,
        name="Moi",
        is_default=True,
        height_cm=Decimal("170.0"),
        chest_cm=Decimal("90.0"),
        waist_cm=Decimal("75.0"),
        hips_cm=Decimal("95.0"),
        shoulder_width_cm=Decimal("40.0"),
        sleeve_length_cm=Decimal("60.0"),
    )


@pytest.fixture
def cart_custom(client_user, product_custom_measures, measurement_profile):
    """Panier avec mesures custom (profil)."""
    cart, _ = Cart.objects.get_or_create(user=client_user)
    CartItem.objects.create(
        cart=cart,
        product=product_custom_measures,
        variant=product_custom_measures.variants.first(),
        quantity=1,
        measurements={
            "mode": "custom",
            "profile_id": measurement_profile.pk,
            "profile_name": "Moi",
            "height_cm": 170, "chest_cm": 90, "waist_cm": 75, "hips_cm": 95,
            "shoulder_width_cm": 40, "sleeve_length_cm": 60,
        },
    )
    return cart


# =====================================================================
# Règle critique : snapshot figé
# =====================================================================
@pytest.mark.django_db
class TestSnapshotIsFrozen:
    def test_snapshot_captured_at_checkout(self, client_user, cart_custom, address_client):
        """Après checkout, le snapshot contient les mesures du moment."""
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        item = order.items.first()
        assert item.measurements_snapshot["height_cm"] == 170
        assert item.measurements_snapshot["chest_cm"] == 90
        assert item.measurements_snapshot["waist_cm"] == 75

    def test_modify_profile_after_checkout_does_not_affect_order(self, client_user, cart_custom, address_client, measurement_profile):
        """
        ⭐ Règle critique : modifier MeasurementProfile.height_cm après checkout
        ne change PAS OrderItem.measurements_snapshot.
        """
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        item = order.items.first()
        assert item.measurements_snapshot["height_cm"] == 170

        # On modifie maintenant le profil source
        measurement_profile.height_cm = Decimal("185.0")
        measurement_profile.chest_cm = Decimal("105.0")
        measurement_profile.save()

        # Le snapshot de la commande doit rester intact
        item.refresh_from_db()
        assert item.measurements_snapshot["height_cm"] == 170
        assert item.measurements_snapshot["chest_cm"] == 90

    def test_delete_profile_after_checkout_does_not_affect_order(self, client_user, cart_custom, address_client, measurement_profile):
        """⭐ Supprimer le profil ne doit pas affecter la commande."""
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        item = order.items.first()
        snapshot_before = dict(item.measurements_snapshot)

        measurement_profile.delete()

        item.refresh_from_db()
        assert item.measurements_snapshot == snapshot_before
        # Le lien FK (profile_id) pointe vers un id orphelin mais le snapshot reste
        assert item.measurements_snapshot["height_cm"] == 170

    def test_measurements_text_generated(self, client_user, cart_custom, address_client):
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        item = order.items.first()
        assert item.measurements_text
        assert "Hauteur" in item.measurements_text
        assert "170" in item.measurements_text
        assert "Tour de poitrine" in item.measurements_text

    def test_modify_profile_does_not_affect_measurements_text(self, client_user, cart_custom, address_client, measurement_profile):
        """Le texte figé reste identique après modification du profil."""
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        text_before = order.items.first().measurements_text

        measurement_profile.height_cm = Decimal("190.0")
        measurement_profile.save()

        order.items.first().refresh_from_db()
        assert order.items.first().measurements_text == text_before


# =====================================================================
# Modes : standard vs custom, adulte vs enfant
# =====================================================================
@pytest.mark.django_db
class TestMeasurementModes:
    def test_standard_mode_text(self, client_user, product_seller, address_client):
        cart, _ = Cart.objects.get_or_create(user=client_user)
        CartItem.objects.create(
            cart=cart, product=product_seller,
            variant=product_seller.variants.first(),
            quantity=1, measurements={"mode": "standard"},
        )
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        item = order.items.first()
        assert item.measurements_snapshot["mode"] == "standard"
        assert "Taille standard" in item.measurements_text

    def test_child_measurements(self, client_user, product_custom_measures, address_client):
        cart, _ = Cart.objects.get_or_create(user=client_user)
        CartItem.objects.create(
            cart=cart, product=product_custom_measures,
            variant=product_custom_measures.variants.first(),
            quantity=1,
            measurements={
                "mode": "custom",
                "is_child": True,
                "child_age": 8,
                "child_height_cm": 130,
            },
        )
        order = create_order_from_cart(
            user=client_user,
            validated_data={"address_id": address_client.pk},
        )
        item = order.items.first()
        snap = item.measurements_snapshot
        assert snap["is_child"] is True
        assert snap["child_age"] == 8
        assert snap["child_height_cm"] == 130
        assert "Âge : 8 ans" in item.measurements_text
        assert "Taille enfant : 130 cm" in item.measurements_text


# =====================================================================
# Tests unitaires du formatter
# =====================================================================
class TestFormatMeasurementsText:
    def test_empty_returns_empty(self):
        assert format_measurements_text({}) == ""
        assert format_measurements_text(None) == ""

    def test_standard_mode(self):
        assert format_measurements_text({"mode": "standard"}) == "Taille standard"

    def test_adult_full(self):
        text = format_measurements_text({
            "mode": "custom",
            "height_cm": 170, "chest_cm": 90, "waist_cm": 75,
            "hips_cm": 95, "shoulder_width_cm": 40, "sleeve_length_cm": 60,
        })
        assert "Hauteur : 170 cm" in text
        assert "Tour de poitrine : 90 cm" in text
        assert "Tour de taille : 75 cm" in text
        assert "Tour de hanches : 95 cm" in text
        assert "Épaules : 40 cm" in text
        assert "Longueur manche : 60 cm" in text

    def test_child_only(self):
        text = format_measurements_text({
            "mode": "custom", "is_child": True,
            "child_age": 6, "child_height_cm": 115,
        })
        assert "Âge : 6 ans" in text
        assert "Taille enfant : 115 cm" in text

    def test_partial_values_only_included(self):
        text = format_measurements_text({
            "mode": "custom", "height_cm": 170,  # seul champ fourni
        })
        assert "Hauteur : 170 cm" in text
        assert "Tour de poitrine" not in text  # non fourni → pas dans le texte

    def test_profile_name_appended(self):
        text = format_measurements_text({
            "mode": "custom", "height_cm": 170, "profile_name": "Sport",
        })
        assert "(profil : Sport)" in text
