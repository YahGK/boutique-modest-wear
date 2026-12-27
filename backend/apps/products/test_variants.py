"""
Tests des variants + propriétés Product.
Couvre : slug auto, SKU auto, variant_identity, effective_price (priorités),
total_stock, is_published, unicité Size et Variant.
"""
from decimal import Decimal

import pytest
from django.db import IntegrityError

from apps.products.models import Color, Product, ProductVariant, Size


# =====================================================================
# Fixtures locales
# =====================================================================
@pytest.fixture
def product_base(db, seller_profile):
    """Produit 'nu' (sans variant), prix 100€."""
    return Product.objects.create(
        name="Produit Test Base",
        genre="femme",
        seller=seller_profile,
        base_price=Decimal("100.00"),
        is_active=True,
        moderation_status=Product.ModerationStatus.APPROVED,
    )


# =====================================================================
# Product : slug, prix, published, stock
# =====================================================================
@pytest.mark.django_db
class TestProductAutoFields:
    def test_slug_auto_generated_from_name(self, product_base):
        assert product_base.slug == "produit-test-base"

    def test_slug_not_overwritten_if_provided(self, seller_profile):
        p = Product.objects.create(
            name="Nom Bizarre!! 2026",
            slug="custom-slug",
            genre="femme", seller=seller_profile,
            base_price=Decimal("50.00"),
        )
        assert p.slug == "custom-slug"


@pytest.mark.django_db
class TestProductEffectivePrice:
    def test_base_price_when_no_promo(self, product_base):
        assert product_base.effective_price == Decimal("100.00")

    def test_promo_price_takes_priority(self, product_base):
        product_base.promo_price = Decimal("79.00")
        product_base.save()
        assert product_base.effective_price == Decimal("79.00")


@pytest.mark.django_db
class TestProductPublished:
    def test_published_when_active_and_approved(self, product_base):
        assert product_base.is_published is True

    def test_not_published_when_pending(self, product_base):
        product_base.moderation_status = Product.ModerationStatus.PENDING
        product_base.save()
        assert product_base.is_published is False

    def test_not_published_when_inactive(self, product_base):
        product_base.is_active = False
        product_base.save()
        assert product_base.is_published is False


@pytest.mark.django_db
class TestProductTotalStock:
    def test_total_stock_sums_active_variants(self, product_base, size_adulte, color_noir):
        ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_noir, stock=5,
        )
        assert product_base.total_stock == 5

    def test_total_stock_excludes_inactive_variants(self, product_base, size_adulte, color_noir):
        ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_noir, stock=5,
        )
        # variant_identity = f"{product}-{size}-{color}" est UNIQUE :
        # on utilise une AUTRE couleur pour le variant inactif
        color_blanc = Color.objects.create(name="Blanc")
        ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_blanc,
            stock=10, is_active=False,
        )
        assert product_base.total_stock == 5


# =====================================================================
# ProductVariant : SKU, variant_identity, prix
# =====================================================================
@pytest.mark.django_db
class TestVariantAutoFields:
    def test_sku_auto_generated(self, product_base, size_adulte, color_noir):
        v = ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_noir, stock=1,
        )
        # slug-produit-M-NOIR
        assert v.sku == "PRODUIT-TEST-BASE-M-NOIR"

    def test_sku_custom_preserved(self, product_base, size_adulte, color_noir):
        v = ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_noir,
            stock=1, sku="MY-SKU-001",
        )
        assert v.sku == "MY-SKU-001"

    def test_variant_identity_format(self, product_base, size_adulte, color_noir):
        v = ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_noir, stock=1,
        )
        expected = f"{product_base.pk}-{size_adulte.pk}-{color_noir.pk}"
        assert v.variant_identity == expected


@pytest.mark.django_db
class TestVariantEffectivePrice:
    def test_override_takes_priority(self, product_base, size_adulte, color_noir):
        product_base.promo_price = Decimal("80.00")
        product_base.save()
        v = ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_noir,
            stock=1, price_override=Decimal("60.00"),
        )
        assert v.effective_price == Decimal("60.00")

    def test_promo_used_when_no_override(self, product_base, size_adulte, color_noir):
        product_base.promo_price = Decimal("80.00")
        product_base.save()
        v = ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_noir, stock=1,
        )
        assert v.effective_price == Decimal("80.00")

    def test_base_used_when_no_promo_no_override(self, product_base, size_adulte, color_noir):
        v = ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_noir, stock=1,
        )
        assert v.effective_price == Decimal("100.00")


# =====================================================================
# Contraintes d'unicité
# =====================================================================
@pytest.mark.django_db
class TestVariantUniqueness:
    def test_duplicate_product_size_color_raises(self, product_base, size_adulte, color_noir):
        ProductVariant.objects.create(
            product=product_base, size=size_adulte, color=color_noir, stock=1,
        )
        with pytest.raises(IntegrityError):
            ProductVariant.objects.create(
                product=product_base, size=size_adulte, color=color_noir, stock=1,
            )


@pytest.mark.django_db
class TestSizeUniqueness:
    def test_duplicate_name_and_size_type_raises(self, db):
        Size.objects.create(name="XXL", size_type="adulte", order=99)
        with pytest.raises(IntegrityError):
            Size.objects.create(name="XXL", size_type="adulte", order=100)

    def test_same_name_different_type_ok(self, db):
        Size.objects.create(name="S", size_type="adulte", order=1)
        # Pas de conflit : size_type différent
        s = Size.objects.create(name="S", size_type="enfant", order=1)
        assert s.pk is not None
