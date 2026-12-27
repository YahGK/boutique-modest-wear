"""
Tests de la modération produit via HTTP.
Basé sur views_moderation.py + services_moderation.py.
"""
from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.products.models import Product, ProductModerationHistory, ProductVariant


# =====================================================================
# Fixtures locales
# =====================================================================
@pytest.fixture
def manager_user(db):
    return User.objects.create_user(
        email="manager-mod@test.com", password="Str0ng!Passw0rd2026",
        role="manager", email_verified=True,
    )


@pytest.fixture
def pending_product(db, seller_profile, size_adulte, color_noir):
    p = Product.objects.create(
        name="Produit En Attente",
        genre="femme", seller=seller_profile,
        base_price=Decimal("80.00"),
        is_active=True,
        moderation_status=Product.ModerationStatus.PENDING,
    )
    ProductVariant.objects.create(
        product=p, size=size_adulte, color=color_noir, stock=5,
    )
    return p


@pytest.fixture
def approved_product(db, seller_profile, size_adulte, color_noir):
    p = Product.objects.create(
        name="Produit Approuve",
        genre="femme", seller=seller_profile,
        base_price=Decimal("80.00"),
        is_active=True,
        moderation_status=Product.ModerationStatus.APPROVED,
    )
    ProductVariant.objects.create(
        product=p, size=size_adulte, color=color_noir, stock=5,
    )
    return p


def _api_for(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


# =====================================================================
# Permissions (IsManager)
# =====================================================================
@pytest.mark.django_db
class TestModerationPermissions:
    def test_list_anonymous_401(self, db):
        r = APIClient().get("/api/admin/product-moderation/")
        assert r.status_code == 401

    def test_list_seller_403(self, vendeur_user, db):
        r = _api_for(vendeur_user).get("/api/admin/product-moderation/")
        assert r.status_code == 403

    def test_list_client_403(self, client_user, db):
        r = _api_for(client_user).get("/api/admin/product-moderation/")
        assert r.status_code == 403

    def test_list_manager_200(self, manager_user, db):
        r = _api_for(manager_user).get("/api/admin/product-moderation/")
        assert r.status_code == 200

    def test_list_admin_200(self, admin_user, db):
        r = _api_for(admin_user).get("/api/admin/product-moderation/")
        assert r.status_code == 200

    def test_approve_seller_403(self, vendeur_user, pending_product):
        r = _api_for(vendeur_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/approve/"
        )
        assert r.status_code == 403


# =====================================================================
# Liste / détail
# =====================================================================
@pytest.mark.django_db
class TestModerationList:
    def test_filter_by_status_pending(self, manager_user, pending_product, approved_product):
        r = _api_for(manager_user).get(
            "/api/admin/product-moderation/?moderation_status=pending"
        )
        assert r.status_code == 200
        ids = [item["id"] for item in r.data]
        assert pending_product.pk in ids
        assert approved_product.pk not in ids

    def test_filter_by_status_approved(self, manager_user, pending_product, approved_product):
        r = _api_for(manager_user).get(
            "/api/admin/product-moderation/?moderation_status=approved"
        )
        ids = [item["id"] for item in r.data]
        assert approved_product.pk in ids
        assert pending_product.pk not in ids

    def test_detail_endpoint(self, manager_user, pending_product):
        r = _api_for(manager_user).get(
            f"/api/admin/product-moderation/{pending_product.pk}/"
        )
        assert r.status_code == 200
        assert r.data["id"] == pending_product.pk

    def test_detail_unknown_404(self, manager_user, db):
        r = _api_for(manager_user).get("/api/admin/product-moderation/99999/")
        assert r.status_code == 404


# =====================================================================
# Approve (service : pas de validation → 200 garanti)
# =====================================================================
@pytest.mark.django_db
class TestApprove:
    def test_approve_sets_status_approved(self, manager_user, pending_product):
        r = _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/approve/"
        )
        assert r.status_code == 200
        pending_product.refresh_from_db()
        assert pending_product.moderation_status == Product.ModerationStatus.APPROVED

    def test_approve_creates_history(self, manager_user, pending_product):
        before = ProductModerationHistory.objects.filter(product=pending_product).count()
        _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/approve/"
        )
        after = ProductModerationHistory.objects.filter(product=pending_product).count()
        assert after == before + 1
        last = ProductModerationHistory.objects.filter(product=pending_product).first()
        assert last.to_status == Product.ModerationStatus.APPROVED

    def test_approve_sets_approved_at_and_by(self, manager_user, pending_product):
        assert pending_product.approved_at is None
        assert pending_product.approved_by is None
        _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/approve/"
        )
        pending_product.refresh_from_db()
        assert pending_product.approved_at is not None
        assert pending_product.approved_by == manager_user

    def test_approve_clears_rejection_reason(self, manager_user, pending_product):
        pending_product.rejection_reason = "ancien motif"
        pending_product.save()
        _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/approve/"
        )
        pending_product.refresh_from_db()
        assert pending_product.rejection_reason == ""


# =====================================================================
# Reject (service : reason obligatoire → 400 si vide)
# =====================================================================
@pytest.mark.django_db
class TestReject:
    def test_reject_without_reason_400(self, manager_user, pending_product):
        r = _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/reject/",
            {}, format="json",
        )
        assert r.status_code == 400
        pending_product.refresh_from_db()
        assert pending_product.moderation_status == Product.ModerationStatus.PENDING

    def test_reject_with_reason_sets_status(self, manager_user, pending_product):
        r = _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/reject/",
            {"reason": "Photos insuffisantes", "note": "Revoir"},
            format="json",
        )
        assert r.status_code == 200
        pending_product.refresh_from_db()
        assert pending_product.moderation_status == Product.ModerationStatus.REJECTED
        assert "Photos insuffisantes" in pending_product.rejection_reason

    def test_reject_creates_history(self, manager_user, pending_product):
        _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/reject/",
            {"reason": "Incomplet"}, format="json",
        )
        last = ProductModerationHistory.objects.filter(product=pending_product).first()
        assert last.to_status == Product.ModerationStatus.REJECTED

    def test_reject_clears_approved_at(self, manager_user, pending_product):
        pending_product.approved_at = pending_product.created_at
        pending_product.save()
        _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/reject/",
            {"reason": "Non conforme"}, format="json",
        )
        pending_product.refresh_from_db()
        assert pending_product.approved_at is None


# =====================================================================
# Request changes (service : note obligatoire → 400 si vide)
# =====================================================================
@pytest.mark.django_db
class TestRequestChanges:
    def test_request_changes_without_note_400(self, manager_user, pending_product):
        r = _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/request-changes/",
            {}, format="json",
        )
        assert r.status_code == 400

    def test_request_changes_with_note_200(self, manager_user, pending_product):
        r = _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/request-changes/",
            {"note": "Ajouter une photo"}, format="json",
        )
        assert r.status_code == 200
        pending_product.refresh_from_db()
        assert pending_product.moderation_status == Product.ModerationStatus.PENDING
        assert "Ajouter une photo" in pending_product.rejection_reason


# =====================================================================
# Suspend (service : reason obligatoire → 400 si vide)
# =====================================================================
@pytest.mark.django_db
class TestSuspend:
    def test_suspend_without_reason_400(self, manager_user, approved_product):
        r = _api_for(manager_user).post(
            f"/api/admin/product-moderation/{approved_product.pk}/suspend/",
            {}, format="json",
        )
        assert r.status_code == 400

    def test_suspend_with_reason_sets_status(self, manager_user, approved_product):
        r = _api_for(manager_user).post(
            f"/api/admin/product-moderation/{approved_product.pk}/suspend/",
            {"reason": "Contenu non conforme"}, format="json",
        )
        assert r.status_code == 200
        approved_product.refresh_from_db()
        assert approved_product.moderation_status == Product.ModerationStatus.SUSPENDED


# =====================================================================
# Historique
# =====================================================================
@pytest.mark.django_db
class TestHistory:
    def test_history_endpoint_returns_entries(self, manager_user, pending_product):
        _api_for(manager_user).post(
            f"/api/admin/product-moderation/{pending_product.pk}/approve/"
        )
        r = _api_for(manager_user).get(
            f"/api/admin/product-moderation/{pending_product.pk}/history/"
        )
        assert r.status_code == 200
        assert len(r.data) >= 1
        assert any(item["to_status"] == "approved" for item in r.data)

    def test_history_empty_initially(self, manager_user, pending_product):
        r = _api_for(manager_user).get(
            f"/api/admin/product-moderation/{pending_product.pk}/history/"
        )
        assert r.status_code == 200
        assert len(r.data) == 0
