"""
Tests contact + claims (côté client/public uniquement).
Les endpoints admin (/api/admin/contact/*) seront testés séparément.
"""
from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.contact.models import Claim, ContactMessage
from apps.orders.models import Order


# =====================================================================
# Fixtures locales
# =====================================================================
@pytest.fixture
def contact_message_payload():
    return {
        "name": "Visiteur Test",
        "email": "visiteur@test.com",
        "phone": "+25377000000",
        "subject": "Question sur une commande",
        "message": "Bonjour, je voudrais des informations sur ma commande.",
    }


@pytest.fixture
def claim_payload():
    return {
        "subject": "Produit non reçu",
        "description": "Je n'ai jamais reçu ma commande.",
    }


@pytest.fixture
def other_client(db):
    return User.objects.create_user(
        email="other-claim@test.com", password="Str0ng!Passw0rd2026",
        role="client", email_verified=True,
    )


def _api_for(user):
    c = APIClient()
    if user:
        c.force_authenticate(user=user)
    return c


# =====================================================================
# Contact messages (public)
# =====================================================================
@pytest.mark.django_db
class TestContactMessageCreate:
    def test_public_can_create_message(self, contact_message_payload):
        r = APIClient().post(
            "/api/contact/messages/", contact_message_payload, format="json",
        )
        assert r.status_code == 201
        assert ContactMessage.objects.count() == 1
        msg = ContactMessage.objects.first()
        assert msg.email == "visiteur@test.com"
        assert msg.subject == "Question sur une commande"

    def test_message_default_status_nouveau(self, contact_message_payload):
        APIClient().post("/api/contact/messages/", contact_message_payload, format="json")
        msg = ContactMessage.objects.first()
        assert msg.status == ContactMessage.Status.NOUVEAU

    def test_message_requires_name(self, contact_message_payload):
        contact_message_payload["name"] = ""
        r = APIClient().post("/api/contact/messages/", contact_message_payload, format="json")
        assert r.status_code == 400
        assert "name" in r.data

    def test_message_requires_email(self, contact_message_payload):
        contact_message_payload["email"] = ""
        r = APIClient().post("/api/contact/messages/", contact_message_payload, format="json")
        assert r.status_code == 400
        assert "email" in r.data

    def test_message_requires_subject(self, contact_message_payload):
        contact_message_payload["subject"] = ""
        r = APIClient().post("/api/contact/messages/", contact_message_payload, format="json")
        assert r.status_code == 400
        assert "subject" in r.data

    def test_message_too_short_400(self, contact_message_payload):
        contact_message_payload["message"] = "court"
        r = APIClient().post("/api/contact/messages/", contact_message_payload, format="json")
        assert r.status_code == 400

    def test_message_phone_optional(self, contact_message_payload):
        contact_message_payload["phone"] = ""
        r = APIClient().post("/api/contact/messages/", contact_message_payload, format="json")
        assert r.status_code == 201

    def test_message_invalid_email_400(self, contact_message_payload):
        contact_message_payload["email"] = "not-an-email"
        r = APIClient().post("/api/contact/messages/", contact_message_payload, format="json")
        assert r.status_code == 400


# =====================================================================
# Claims (authenticated client)
# =====================================================================
@pytest.mark.django_db
class TestClaimsListCreate:
    def test_anonymous_cannot_list_claims(self, db):
        r = APIClient().get("/api/contact/claims/")
        assert r.status_code == 401

    def test_anonymous_cannot_create_claim(self, claim_payload, db):
        r = APIClient().post("/api/contact/claims/", claim_payload, format="json")
        assert r.status_code == 401

    def test_client_lists_only_own_claims(self, client_user, other_client, claim_payload):
        Claim.objects.create(user=client_user, **claim_payload)
        Claim.objects.create(user=other_client, subject="Autre", description="Autre")

        r = _api_for(client_user).get("/api/contact/claims/")
        assert r.status_code == 200
        assert len(r.data) == 1
        assert r.data[0]["subject"] == "Produit non reçu"

    def test_client_creates_claim(self, client_user, claim_payload):
        r = _api_for(client_user).post(
            "/api/contact/claims/", claim_payload, format="json",
        )
        assert r.status_code == 201
        assert Claim.objects.count() == 1
        claim = Claim.objects.first()
        assert claim.user == client_user
        assert claim.status == Claim.Status.OUVERTE

    def test_claim_with_own_order_ok(self, client_user, claim_payload):
        order = Order.objects.create(
            user=client_user,
            shipping_address_snapshot={"full_name": "X"},
            subtotal=Decimal("100.00"),
            total=Decimal("105.00"),
        )
        claim_payload["order"] = order.pk
        r = _api_for(client_user).post(
            "/api/contact/claims/", claim_payload, format="json",
        )
        assert r.status_code == 201
        assert Claim.objects.first().order_id == order.pk

    def test_claim_with_other_users_order_400(self, client_user, other_client, claim_payload):
        """Un client ne peut pas lier une claim à la commande de quelqu'un d'autre."""
        order = Order.objects.create(
            user=other_client,
            shipping_address_snapshot={"full_name": "X"},
            subtotal=Decimal("100.00"),
            total=Decimal("105.00"),
        )
        claim_payload["order"] = order.pk
        r = _api_for(client_user).post(
            "/api/contact/claims/", claim_payload, format="json",
        )
        assert r.status_code == 400
        assert "order" in r.data
        assert Claim.objects.count() == 0

    def test_claim_without_order_ok(self, client_user, claim_payload):
        """Le champ order est optionnel."""
        r = _api_for(client_user).post(
            "/api/contact/claims/", claim_payload, format="json",
        )
        assert r.status_code == 201
        assert Claim.objects.first().order_id is None

    def test_claim_requires_subject(self, client_user, claim_payload):
        claim_payload["subject"] = ""
        r = _api_for(client_user).post(
            "/api/contact/claims/", claim_payload, format="json",
        )
        assert r.status_code == 400

    def test_claim_requires_description(self, client_user, claim_payload):
        claim_payload["description"] = ""
        r = _api_for(client_user).post(
            "/api/contact/claims/", claim_payload, format="json",
        )
        assert r.status_code == 400
