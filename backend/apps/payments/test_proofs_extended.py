"""
Tests étendus pour les preuves de paiement.
Couvre :
- ⭐ RÈGLE CRITIQUE #1 : accès protégé aux fichiers (owner / admin / autre / anonyme)
- Upload : validations format, taille, ownership
- Re-upload après refus
- Calcul de commission à l'acceptation (10% par défaut)
"""
from decimal import Decimal

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.accounts.models import Address, User
from apps.cart.models import Cart, CartItem
from apps.orders.models import Order, SubOrder
from apps.orders.services import create_order_from_cart
from apps.payments.models import Payment, PaymentProof
from apps.payments.services import accept_payment_proof, refuse_payment_proof
from apps.products.models import Color, Product, ProductVariant, Size
from apps.sellers.models import SellerProfile


# =====================================================================
# Fixtures
# =====================================================================
@pytest.fixture
def pdf_file():
    """Un mini PDF valide (juste un en-tête PDF, suffit pour la validation)."""
    return SimpleUploadedFile(
        "proof.pdf",
        b"%PDF-1.4\n%fake\n",
        content_type="application/pdf",
    )


@pytest.fixture
def png_file():
    return SimpleUploadedFile(
        "proof.png",
        b"\x89PNG\r\n\x1a\n" + b"\x00" * 100,
        content_type="image/png",
    )


@pytest.fixture
def bad_file():
    return SimpleUploadedFile(
        "malware.exe",
        b"MZ\x90\x00",
        content_type="application/octet-stream",
    )


@pytest.fixture
def client_with_order(client_user, db):
    """Client avec une commande prête (statut EN_ATTENTE_PAIEMENT)."""
    seller_user = User.objects.create_user(
        email="seller-pay@test.com", password="Str0ng!Pass2026",
        role="vendeur", email_verified=True,
    )
    seller = SellerProfile.objects.create(
        user=seller_user, commercial_name="Seller", manager_name="M",
        email="seller-pay@test.com", phone="+336", country="FR",
        city="Paris", address="1 rue",
    )
    size = Size.objects.create(name="M", size_type="adulte", order=1)
    color = Color.objects.create(name="Noir")
    product = Product.objects.create(
        name="Produit", genre="femme", seller=seller,
        base_price=Decimal("100.00"),
        moderation_status=Product.ModerationStatus.APPROVED,
    )
    ProductVariant.objects.create(product=product, size=size, color=color, stock=10)
    address = Address.objects.create(
        user=client_user, full_name="Client", phone="+253",
        line1="rue", city="Djibouti", country="Djibouti",
    )
    cart = Cart.objects.create(user=client_user)
    CartItem.objects.create(
        cart=cart, product=product, variant=product.variants.first(),
        quantity=1, measurements={"mode": "standard"},
    )
    order = create_order_from_cart(
        user=client_user, validated_data={"address_id": address.pk},
    )
    return {
        "client": client_user,
        "order": order,
        "payment": order.payment,
        "seller": seller,
        "product": product,
    }


@pytest.fixture
def other_client(db):
    return User.objects.create_user(
        email="other@test.com", password="Str0ng!Pass2026",
        role="client", email_verified=True,
    )


@pytest.fixture
def admin_user(db):
    return User.objects.create_user(
        email="admin-pay@test.com", password="Str0ng!Pass2026",
        role="admin", email_verified=True,
    )


@pytest.fixture
def manager_user(db):
    return User.objects.create_user(
        email="manager-pay@test.com", password="Str0ng!Pass2026",
        role="manager", email_verified=True,
    )


def _api_for(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


# =====================================================================
# ⭐ Règle critique #1 : accès protégé aux fichiers
# =====================================================================
@pytest.mark.django_db
class TestProofFileAccess:
    def _create_proof(self, payment, file):
        return PaymentProof.objects.create(payment=payment, file=file)

    def test_owner_can_download_file(self, client_with_order, pdf_file):
        proof = self._create_proof(client_with_order["payment"], pdf_file)
        c = _api_for(client_with_order["client"])
        r = c.get(f"/api/payments/proofs/{proof.pk}/file/")
        assert r.status_code == 200

    def test_other_client_cannot_download_file(self, client_with_order, other_client, pdf_file):
        """⭐ Un client ne doit JAMAIS voir la preuve d'un autre client.
        Le code renvoie 404 (pour ne pas révéler l'existence), pas 403."""
        proof = self._create_proof(client_with_order["payment"], pdf_file)
        c = _api_for(other_client)
        r = c.get(f"/api/payments/proofs/{proof.pk}/file/")
        assert r.status_code == 404

    def test_admin_can_download_any_file(self, client_with_order, admin_user, pdf_file):
        proof = self._create_proof(client_with_order["payment"], pdf_file)
        c = _api_for(admin_user)
        r = c.get(f"/api/payments/proofs/{proof.pk}/file/")
        assert r.status_code == 200

    def test_manager_can_download_any_file(self, client_with_order, manager_user, pdf_file):
        proof = self._create_proof(client_with_order["payment"], pdf_file)
        c = _api_for(manager_user)
        r = c.get(f"/api/payments/proofs/{proof.pk}/file/")
        assert r.status_code == 200

    def test_anonymous_cannot_download(self, client_with_order, pdf_file):
        proof = self._create_proof(client_with_order["payment"], pdf_file)
        c = APIClient()
        r = c.get(f"/api/payments/proofs/{proof.pk}/file/")
        assert r.status_code == 401

    def test_nonexistent_proof_returns_404(self, admin_user):
        c = _api_for(admin_user)
        r = c.get("/api/payments/proofs/99999/file/")
        assert r.status_code == 404


# =====================================================================
# Upload d'une preuve
# =====================================================================
@pytest.mark.django_db
class TestProofUpload:
    def test_owner_can_upload(self, client_with_order, pdf_file):
        c = _api_for(client_with_order["client"])
        r = c.post(
            f"/api/payments/orders/{client_with_order['order'].number}/proofs/",
            {"file": pdf_file, "note": "voici ma preuve"},
            format="multipart",
        )
        assert r.status_code == 201
        assert PaymentProof.objects.count() == 1
        proof = PaymentProof.objects.first()
        assert proof.status == PaymentProof.Status.EN_ATTENTE

    def test_upload_sets_order_status_to_preuve_envoyee(self, client_with_order, pdf_file):
        c = _api_for(client_with_order["client"])
        c.post(
            f"/api/payments/orders/{client_with_order['order'].number}/proofs/",
            {"file": pdf_file}, format="multipart",
        )
        client_with_order["order"].refresh_from_db()
        assert client_with_order["order"].status == Order.Status.PREUVE_ENVOYEE

    def test_upload_on_other_users_order_404(self, client_with_order, other_client, pdf_file):
        """On ne peut pas uploader sur la commande de quelqu'un d'autre."""
        c = _api_for(other_client)
        r = c.post(
            f"/api/payments/orders/{client_with_order['order'].number}/proofs/",
            {"file": pdf_file}, format="multipart",
        )
        assert r.status_code == 404

    def test_upload_bad_format_rejected(self, client_with_order, bad_file):
        """Fichier .exe → rejeté par le validator d'extension."""
        c = _api_for(client_with_order["client"])
        r = c.post(
            f"/api/payments/orders/{client_with_order['order'].number}/proofs/",
            {"file": bad_file}, format="multipart",
        )
        assert r.status_code == 400
        assert PaymentProof.objects.count() == 0

    def test_upload_anonymous_401(self, client_with_order, pdf_file):
        c = APIClient()
        r = c.post(
            f"/api/payments/orders/{client_with_order['order'].number}/proofs/",
            {"file": pdf_file}, format="multipart",
        )
        assert r.status_code == 401

    def test_reupload_after_refusal_allowed(self, client_with_order, pdf_file, admin_user):
        """Après refus, le client peut renvoyer une nouvelle preuve."""
        c = _api_for(client_with_order["client"])
        # 1er upload
        r1 = c.post(
            f"/api/payments/orders/{client_with_order['order'].number}/proofs/",
            {"file": pdf_file}, format="multipart",
        )
        assert r1.status_code == 201
        proof1 = PaymentProof.objects.first()

        # Refus
        refuse_payment_proof(proof1, by_user=admin_user, reason="illisible")
        client_with_order["order"].refresh_from_db()
        assert client_with_order["order"].status == Order.Status.EN_ATTENTE_PAIEMENT

        # 2e upload
        pdf_file2 = SimpleUploadedFile("proof2.pdf", b"%PDF-1.4\n%v2\n", content_type="application/pdf")
        r2 = c.post(
            f"/api/payments/orders/{client_with_order['order'].number}/proofs/",
            {"file": pdf_file2}, format="multipart",
        )
        assert r2.status_code == 201
        assert PaymentProof.objects.count() == 2


# =====================================================================
# Liste des preuves (GET /api/payments/proofs/)
# =====================================================================
@pytest.mark.django_db
class TestProofList:
    def test_list_returns_only_own_proofs(self, client_with_order, other_client, pdf_file):
        PaymentProof.objects.create(payment=client_with_order["payment"], file=pdf_file)
        c = _api_for(other_client)
        r = c.get("/api/payments/proofs/")
        assert r.status_code == 200
        assert len(r.data) == 0

    def test_list_returns_own_proofs(self, client_with_order, pdf_file):
        PaymentProof.objects.create(payment=client_with_order["payment"], file=pdf_file)
        c = _api_for(client_with_order["client"])
        r = c.get("/api/payments/proofs/")
        assert r.status_code == 200
        assert len(r.data) == 1

    def test_list_anonymous_401(self, db):
        r = APIClient().get("/api/payments/proofs/")
        assert r.status_code == 401


# =====================================================================
# Calcul de commission à l'acceptation
# =====================================================================
@pytest.mark.django_db
class TestCommissionAtAcceptance:
    def test_accept_creates_commission_10_percent(self, client_with_order, admin_user, pdf_file):
        """Acceptation → Commission créée à 10% + suborder.commission_total mis à jour."""
        from apps.commissions.models import Commission

        proof = PaymentProof.objects.create(payment=client_with_order["payment"], file=pdf_file)
        accept_payment_proof(proof, by_user=admin_user)

        sub = client_with_order["order"].suborders.first()
        sub.refresh_from_db()
        # 10% de 100.00 = 10.00
        assert sub.commission_total == Decimal("10.00")
        assert sub.seller_payout_total == Decimal("90.00")
        assert Commission.objects.count() == 1
        comm = Commission.objects.first()
        assert comm.amount == Decimal("10.00")

    def test_accept_updates_order_status(self, client_with_order, admin_user, pdf_file):
        proof = PaymentProof.objects.create(payment=client_with_order["payment"], file=pdf_file)
        accept_payment_proof(proof, by_user=admin_user)
        client_with_order["order"].refresh_from_db()
        assert client_with_order["order"].status == Order.Status.PAIEMENT_VERIFIE
        assert client_with_order["order"].paid_at is not None

    def test_accept_updates_suborder_status(self, client_with_order, admin_user, pdf_file):
        proof = PaymentProof.objects.create(payment=client_with_order["payment"], file=pdf_file)
        accept_payment_proof(proof, by_user=admin_user)
        sub = client_with_order["order"].suborders.first()
        sub.refresh_from_db()
        assert sub.status == SubOrder.Status.EN_PREPARATION

    def test_refuse_updates_status_back(self, client_with_order, admin_user, pdf_file):
        """Refus → Order repasse en EN_ATTENTE_PAIEMENT (si était PREUVE_ENVOYEE)."""
        proof = PaymentProof.objects.create(payment=client_with_order["payment"], file=pdf_file)
        client_with_order["order"].set_status(Order.Status.PREUVE_ENVOYEE)
        refuse_payment_proof(proof, by_user=admin_user, reason="illisible")
        client_with_order["order"].refresh_from_db()
        assert client_with_order["order"].status == Order.Status.EN_ATTENTE_PAIEMENT
