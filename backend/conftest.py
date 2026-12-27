"""Fixtures partagées — visibles par tous les tests du backend."""
from decimal import Decimal

import pytest

from apps.accounts.models import Address, User
from apps.products.models import Color, Product, ProductVariant, Size
from apps.sellers.models import SellerProfile


@pytest.fixture
def client_user(db):
    return User.objects.create_user(
        email="client-test@orders.test",
        password="Str0ng!Passw0rd2026",
        role="client",
        email_verified=True,
    )


@pytest.fixture
def vendeur_user(db):
    return User.objects.create_user(
        email="vendeur@orders.test",
        password="Str0ng!Passw0rd2026",
        role="vendeur",
        email_verified=True,
    )


@pytest.fixture
def seller_profile(db, vendeur_user):
    return SellerProfile.objects.create(
        user=vendeur_user,
        commercial_name="Test Seller",
        manager_name="Manager Test",
        email="vendeur@orders.test",
        phone="+33600000001",
        country="France",
        city="Paris",
        address="1 rue Test, 75001 Paris",
        description="Vendeur de test",
    )


@pytest.fixture
def size_adulte(db):
    return Size.objects.create(name="M", size_type="adulte", order=2)


@pytest.fixture
def size_enfant(db):
    return Size.objects.create(name="6A", size_type="enfant", order=2)


@pytest.fixture
def color_noir(db):
    return Color.objects.create(name="Noir", hex_code="#000000")


@pytest.fixture
def product_seller(db, seller_profile, size_adulte, color_noir):
    p = Product.objects.create(
        name="Abaya Test Seller",
        genre="femme",
        seller=seller_profile,
        base_price=Decimal("50.00"),
        is_active=True,
        moderation_status=Product.ModerationStatus.APPROVED,
    )
    ProductVariant.objects.create(
        product=p, size=size_adulte, color=color_noir, stock=10, is_active=True,
    )
    return p


@pytest.fixture
def product_platform(db, size_adulte, color_noir):
    p = Product.objects.create(
        name="Hijab Test Plateforme",
        genre="femme",
        seller=None,
        base_price=Decimal("20.00"),
        is_active=True,
        moderation_status=Product.ModerationStatus.APPROVED,
    )
    ProductVariant.objects.create(
        product=p, size=size_adulte, color=color_noir, stock=10, is_active=True,
    )
    return p


@pytest.fixture
def product_custom_measures(db, seller_profile, size_adulte, color_noir):
    p = Product.objects.create(
        name="Caftan Sur Mesure",
        genre="femme",
        seller=seller_profile,
        base_price=Decimal("120.00"),
        requires_measurements=True,
        is_active=True,
        moderation_status=Product.ModerationStatus.APPROVED,
    )
    ProductVariant.objects.create(
        product=p, size=size_adulte, color=color_noir, stock=5, is_active=True,
    )
    return p


@pytest.fixture
def address_client(db, client_user):
    return Address.objects.create(
        user=client_user,
        label="Maison",
        full_name="Client Test",
        phone="+25377000000",
        line1="10 rue de la Paix",
        city="Djibouti",
        country="Djibouti",
        is_default=True,
    )


@pytest.fixture
def api_client():
    from rest_framework.test import APIClient
    return APIClient()


@pytest.fixture
def auth_client(api_client, client_user):
    api_client.force_authenticate(user=client_user)
    return api_client
    settings.REST_FRAMEWORK = {
        **settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_CLASSES": [],
        "DEFAULT_THROTTLE_RATES": {},
    }

@pytest.fixture(autouse=True)
def disable_throttles(request):
    """Desactive le throttling pour tous les tests sauf ceux marques @pytest.mark.throttle.

    DRF capture APIView.throttle_classes au moment ou la classe est definie
    (a l'import). Modifier settings.REST_FRAMEWORK ne suffit pas. On patche
    directement l'attribut de classe sur APIView (les sous-classes en heritent).
    """
    if request.node.get_closest_marker("throttle"):
        yield
        return
    from rest_framework.views import APIView
    original = APIView.throttle_classes
    APIView.throttle_classes = []
    yield
    APIView.throttle_classes = original
