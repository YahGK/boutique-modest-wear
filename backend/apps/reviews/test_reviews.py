"""
Tests reviews (côté public + client).
Les endpoints admin (/api/admin/reviews/*) seront testés séparément
après réception de views_admin.py.
"""
import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.products.models import Product
from apps.reviews.models import Review


# =====================================================================
# Fixtures locales
# =====================================================================
@pytest.fixture
def other_client(db):
    return User.objects.create_user(
        email="other-review@test.com", password="Str0ng!Passw0rd2026",
        role="client", email_verified=True,
    )


def _api_for(user):
    c = APIClient()
    if user:
        c.force_authenticate(user=user)
    return c


# =====================================================================
# Public listing
# =====================================================================
@pytest.mark.django_db
class TestReviewList:
    def test_public_can_list_reviews(self, product_seller, client_user):
        Review.objects.create(product=product_seller, user=client_user, rating=5, comment="Super")
        r = APIClient().get(f"/api/products/{product_seller.slug}/reviews/")
        assert r.status_code == 200
        assert len(r.data) == 1

    def test_only_approved_reviews_shown(self, product_seller, client_user, other_client):
        Review.objects.create(product=product_seller, user=client_user, rating=4, is_approved=True)
        Review.objects.create(product=product_seller, user=other_client, rating=1, is_approved=False)
        r = APIClient().get(f"/api/products/{product_seller.slug}/reviews/")
        assert r.status_code == 200
        assert len(r.data) == 1
        assert r.data[0]["rating"] == 4

    def test_empty_list_when_no_reviews(self, product_seller):
        r = APIClient().get(f"/api/products/{product_seller.slug}/reviews/")
        assert r.status_code == 200
        assert r.data == []

    def test_nonexistent_product_404(self, db):
        r = APIClient().get("/api/products/does-not-exist/reviews/")
        assert r.status_code == 404


# =====================================================================
# Create review
# =====================================================================
@pytest.mark.django_db
class TestReviewCreate:
    def test_anonymous_cannot_post(self, product_seller):
        r = APIClient().post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 5, "comment": "test"},
            format="json",
        )
        assert r.status_code == 401

    def test_client_can_post_review(self, product_seller, client_user):
        r = _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 5, "comment": "Très bonne qualité"},
            format="json",
        )
        assert r.status_code == 201
        assert Review.objects.count() == 1
        rev = Review.objects.first()
        assert rev.user == client_user
        assert rev.product == product_seller
        assert rev.rating == 5

    def test_review_default_approved_true(self, product_seller, client_user):
        """⚠️ Dans ce projet, is_approved=True par défaut (visible immédiatement)."""
        _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 4, "comment": "ok"},
            format="json",
        )
        rev = Review.objects.first()
        assert rev.is_approved is True

    def test_review_appears_immediately_in_list(self, product_seller, client_user):
        """Cohérent avec is_approved=True : POST → visible au GET suivant."""
        _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 5, "comment": "vraiment bien"},
            format="json",
        )
        r = APIClient().get(f"/api/products/{product_seller.slug}/reviews/")
        assert len(r.data) == 1

    def test_one_review_per_user_product(self, product_seller, client_user):
        _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 5, "comment": "1er avis"},
            format="json",
        )
        r = _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 4, "comment": "2ème avis"},
            format="json",
        )
        assert r.status_code == 400
        assert "déjà" in str(r.data).lower()

    def test_two_users_can_review_same_product(self, product_seller, client_user, other_client):
        _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 5, "comment": "ok"},
            format="json",
        )
        r = _api_for(other_client).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 3, "comment": "moyen"},
            format="json",
        )
        assert r.status_code == 201
        assert Review.objects.count() == 2

    def test_rating_required(self, product_seller, client_user):
        r = _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"comment": "pas de note"},
            format="json",
        )
        assert r.status_code == 400
        assert "rating" in r.data

    def test_rating_max_5(self, product_seller, client_user):
        r = _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 10, "comment": "trop haut"},
            format="json",
        )
        assert r.status_code == 400

    def test_rating_min_1(self, product_seller, client_user):
        r = _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 0, "comment": "trop bas"},
            format="json",
        )
        assert r.status_code == 400

    def test_comment_optional(self, product_seller, client_user):
        r = _api_for(client_user).post(
            f"/api/products/{product_seller.slug}/reviews/",
            {"rating": 4},
            format="json",
        )
        assert r.status_code == 201
