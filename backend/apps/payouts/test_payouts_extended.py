"""
Tests paiements vendeur — Groupe 4.
Couvre services (credit, move, commission, payout request/pay/reject)
+ endpoints HTTP (balance, ledger, payouts, admin payouts).
"""
from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.payouts.models import (
    SellerBalance, SellerLedgerEntry, SellerPayout, SellerPayoutTransaction,
)
from apps.payouts.services import (
    get_or_create_balance, credit_seller_pending, move_pending_to_available,
    debit_commission, create_payout_request, mark_payout_paid, reject_payout,
)


# =====================================================================
# Fixtures
# =====================================================================
@pytest.fixture
def manager_user(db):
    return User.objects.create_user(
        email="manager-payout@test.com", password="Str0ng!Passw0rd2026",
        role="manager", email_verified=True,
    )


def _api_for(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


# =====================================================================
# Services — Balance
# =====================================================================
@pytest.mark.django_db
class TestGetOrCreateBalance:
    def test_creates_balance_when_missing(self, seller_profile):
        assert not SellerBalance.objects.filter(seller=seller_profile).exists()
        b = get_or_create_balance(seller_profile)
        assert b.pk is not None
        assert b.pending_amount == Decimal("0.00")
        assert b.available_amount == Decimal("0.00")

    def test_returns_existing_balance(self, seller_profile):
        b1 = get_or_create_balance(seller_profile)
        b2 = get_or_create_balance(seller_profile)
        assert b1.pk == b2.pk


# =====================================================================
# Services — credit_seller_pending
# =====================================================================
@pytest.mark.django_db
class TestCreditSellerPending:
    def test_increases_pending_and_total_earned(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("100.00"), note="test")
        b = get_or_create_balance(seller_profile)
        b.refresh_from_db()
        assert b.pending_amount == Decimal("100.00")
        assert b.total_earned == Decimal("100.00")
        assert b.available_amount == Decimal("0.00")

    def test_creates_sale_pending_ledger(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("50.00"))
        e = SellerLedgerEntry.objects.filter(
            seller=seller_profile,
            entry_type=SellerLedgerEntry.EntryType.SALE_PENDING,
        ).first()
        assert e is not None
        assert e.amount == Decimal("50.00")  # positif

    def test_zero_amount_returns_none(self, seller_profile):
        assert credit_seller_pending(seller_profile, Decimal("0")) is None

    def test_negative_amount_returns_none(self, seller_profile):
        assert credit_seller_pending(seller_profile, Decimal("-10")) is None


# =====================================================================
# Services — move_pending_to_available
# =====================================================================
@pytest.mark.django_db
class TestMovePendingToAvailable:
    def test_moves_pending_to_available(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("200.00"))
        move_pending_to_available(seller_profile, Decimal("150.00"))
        b = get_or_create_balance(seller_profile)
        b.refresh_from_db()
        assert b.pending_amount == Decimal("50.00")
        assert b.available_amount == Decimal("150.00")

    def test_creates_sale_available_ledger(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("100.00"))
        move_pending_to_available(seller_profile, Decimal("100.00"))
        e = SellerLedgerEntry.objects.filter(
            seller=seller_profile,
            entry_type=SellerLedgerEntry.EntryType.SALE_AVAILABLE,
        ).first()
        assert e is not None
        assert e.amount == Decimal("100.00")  # positif

    def test_garde_fou_caps_at_pending(self, seller_profile):
        """Amount > pending → on déplace seulement ce qui existe (garde-fou)."""
        credit_seller_pending(seller_profile, Decimal("50.00"))
        move_pending_to_available(seller_profile, Decimal("200.00"))
        b = get_or_create_balance(seller_profile)
        b.refresh_from_db()
        assert b.pending_amount == Decimal("0.00")
        assert b.available_amount == Decimal("50.00")


# =====================================================================
# Services — debit_commission
# =====================================================================
@pytest.mark.django_db
class TestDebitCommission:
    def test_creates_commission_debit_ledger(self, seller_profile):
        debit_commission(seller_profile, Decimal("10.00"))
        e = SellerLedgerEntry.objects.filter(
            seller=seller_profile,
            entry_type=SellerLedgerEntry.EntryType.COMMISSION_DEBIT,
        ).first()
        assert e is not None
        assert e.amount == Decimal("-10.00")  # NÉGATIF

    def test_does_not_touch_balance(self, seller_profile):
        """La commission ne modifie PAS le balance (déjà déduite du SubOrder)."""
        credit_seller_pending(seller_profile, Decimal("100.00"))
        debit_commission(seller_profile, Decimal("10.00"))
        b = get_or_create_balance(seller_profile)
        b.refresh_from_db()
        assert b.pending_amount == Decimal("100.00")  # inchangé
        assert b.available_amount == Decimal("0.00")


# =====================================================================
# Services — create_payout_request
# =====================================================================
@pytest.mark.django_db
class TestCreatePayoutRequest:
    def _fund_available(self, seller_profile, amount=Decimal("200.00")):
        credit_seller_pending(seller_profile, amount)
        move_pending_to_available(seller_profile, amount)

    def test_creates_payout_when_sufficient(self, seller_profile):
        self._fund_available(seller_profile, Decimal("200.00"))
        payout = create_payout_request(seller_profile, Decimal("100.00"), note="vacances")
        assert payout.status == SellerPayout.Status.REQUESTED
        assert payout.amount == Decimal("100.00")

    def test_raises_if_amount_zero(self, seller_profile):
        with pytest.raises(ValueError, match="invalide|Montant"):
            create_payout_request(seller_profile, Decimal("0"))

    def test_raises_if_insufficient_available(self, seller_profile):
        with pytest.raises(ValueError, match="insuffisant"):
            create_payout_request(seller_profile, Decimal("100.00"))


# =====================================================================
# Services — mark_payout_paid
# =====================================================================
@pytest.mark.django_db
class TestMarkPayoutPaid:
    def _setup_payout(self, seller_profile, amount=Decimal("100.00")):
        credit_seller_pending(seller_profile, Decimal("200.00"))
        move_pending_to_available(seller_profile, Decimal("200.00"))
        return create_payout_request(seller_profile, amount)

    def test_marks_paid_and_creates_transaction(self, seller_profile, manager_user):
        payout = self._setup_payout(seller_profile)
        mark_payout_paid(payout, by_user=manager_user, reference="VIR-001")
        payout.refresh_from_db()
        assert payout.status == SellerPayout.Status.PAID
        assert payout.processed_by == manager_user
        assert payout.processed_at is not None
        assert SellerPayoutTransaction.objects.filter(payout=payout).exists()
        txn = SellerPayoutTransaction.objects.get(payout=payout)
        assert txn.external_reference == "VIR-001"

    def test_debits_available_and_increments_total_paid_out(self, seller_profile, manager_user):
        payout = self._setup_payout(seller_profile, Decimal("100.00"))
        mark_payout_paid(payout, by_user=manager_user)
        b = get_or_create_balance(seller_profile)
        b.refresh_from_db()
        assert b.available_amount == Decimal("100.00")  # 200 - 100
        assert b.total_paid_out == Decimal("100.00")

    def test_creates_payout_debit_ledger(self, seller_profile, manager_user):
        payout = self._setup_payout(seller_profile, Decimal("50.00"))
        mark_payout_paid(payout, by_user=manager_user)
        e = SellerLedgerEntry.objects.filter(
            seller=seller_profile,
            entry_type=SellerLedgerEntry.EntryType.PAYOUT_DEBIT,
        ).first()
        assert e is not None
        assert e.amount == Decimal("-50.00")  # NÉGATIF

    def test_raises_if_already_paid(self, seller_profile, manager_user):
        payout = self._setup_payout(seller_profile)
        mark_payout_paid(payout, by_user=manager_user)
        with pytest.raises(ValueError, match="déjà payé"):
            mark_payout_paid(payout, by_user=manager_user)

    def test_raises_if_insufficient_available_at_payment(self, seller_profile, manager_user):
        """Si le solde a fondu entre demande et paiement → erreur."""
        payout = self._setup_payout(seller_profile, Decimal("100.00"))
        # Simule un autre débit entre-temps
        b = get_or_create_balance(seller_profile)
        b.available_amount = Decimal("50.00")
        b.save()
        with pytest.raises(ValueError, match="insuffisant"):
            mark_payout_paid(payout, by_user=manager_user)


# =====================================================================
# Services — reject_payout
# =====================================================================
@pytest.mark.django_db
class TestRejectPayout:
    def _setup_payout(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("200.00"))
        move_pending_to_available(seller_profile, Decimal("200.00"))
        return create_payout_request(seller_profile, Decimal("100.00"))

    def test_sets_status_rejected_with_reason(self, seller_profile, manager_user):
        payout = self._setup_payout(seller_profile)
        reject_payout(payout, by_user=manager_user, reason="Coordonnées manquantes")
        payout.refresh_from_db()
        assert payout.status == SellerPayout.Status.REJECTED
        assert "Coordonnées" in payout.rejection_reason

    def test_requires_reason(self, seller_profile, manager_user):
        payout = self._setup_payout(seller_profile)
        with pytest.raises(ValueError, match="Motif"):
            reject_payout(payout, by_user=manager_user, reason="")

    def test_cannot_reject_paid_payout(self, seller_profile, manager_user):
        payout = self._setup_payout(seller_profile)
        mark_payout_paid(payout, by_user=manager_user)
        with pytest.raises(ValueError, match="déjà payé"):
            reject_payout(payout, by_user=manager_user, reason="trop tard")


# =====================================================================
# Vues — seller
# =====================================================================
@pytest.mark.django_db
class TestMyBalanceView:
    def test_seller_can_get_balance(self, seller_profile):
        r = _api_for(seller_profile.user).get("/api/seller/balance/")
        assert r.status_code == 200
        assert "pending_amount" in r.data
        assert "available_amount" in r.data

    def test_client_cannot_get_balance(self, client_user, db):
        r = _api_for(client_user).get("/api/seller/balance/")
        assert r.status_code == 403

    def test_anonymous_401(self, db):
        r = APIClient().get("/api/seller/balance/")
        assert r.status_code == 401


@pytest.mark.django_db
class TestMyLedgerView:
    def test_seller_sees_own_ledger(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("100.00"))
        r = _api_for(seller_profile.user).get("/api/seller/ledger/")
        assert r.status_code == 200
        assert len(r.data) >= 1

    def test_client_cannot_see_ledger(self, client_user, db):
        r = _api_for(client_user).get("/api/seller/ledger/")
        assert r.status_code == 403


@pytest.mark.django_db
class TestMyPayoutsView:
    def test_seller_can_list_own_payouts(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("200.00"))
        move_pending_to_available(seller_profile, Decimal("200.00"))
        create_payout_request(seller_profile, Decimal("100.00"))
        r = _api_for(seller_profile.user).get("/api/seller/payouts/")
        assert r.status_code == 200
        assert len(r.data) == 1

    def test_seller_can_create_payout_request(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("200.00"))
        move_pending_to_available(seller_profile, Decimal("200.00"))
        r = _api_for(seller_profile.user).post(
            "/api/seller/payouts/",
            {"amount": "100.00", "note": "ma demande"},
            format="json",
        )
        assert r.status_code == 201
        assert SellerPayout.objects.filter(seller=seller_profile).count() == 1

    def test_seller_cannot_request_too_much(self, seller_profile):
        r = _api_for(seller_profile.user).post(
            "/api/seller/payouts/",
            {"amount": "999.00"},
            format="json",
        )
        assert r.status_code == 400

    def test_client_cannot_access_payouts(self, client_user, db):
        r = _api_for(client_user).get("/api/seller/payouts/")
        assert r.status_code == 403


# =====================================================================
# Vues — admin
# =====================================================================
@pytest.mark.django_db
class TestAdminPayoutListView:
    def test_manager_can_list_payouts(self, seller_profile, manager_user):
        credit_seller_pending(seller_profile, Decimal("200.00"))
        move_pending_to_available(seller_profile, Decimal("200.00"))
        create_payout_request(seller_profile, Decimal("100.00"))
        r = _api_for(manager_user).get("/api/admin/payouts/")
        assert r.status_code == 200
        assert len(r.data) >= 1

    def test_seller_cannot_list_admin_payouts(self, seller_profile):
        r = _api_for(seller_profile.user).get("/api/admin/payouts/")
        assert r.status_code == 403

    def test_filter_by_status_requested(self, seller_profile, manager_user):
        credit_seller_pending(seller_profile, Decimal("200.00"))
        move_pending_to_available(seller_profile, Decimal("200.00"))
        create_payout_request(seller_profile, Decimal("100.00"))
        r = _api_for(manager_user).get("/api/admin/payouts/?status=requested")
        assert r.status_code == 200
        assert all(item["status"] == "requested" for item in r.data)


@pytest.mark.django_db
class TestAdminPayoutPayView:
    def _create_payout(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("200.00"))
        move_pending_to_available(seller_profile, Decimal("200.00"))
        return create_payout_request(seller_profile, Decimal("100.00"))

    def test_manager_can_pay_payout(self, seller_profile, manager_user):
        payout = self._create_payout(seller_profile)
        r = _api_for(manager_user).post(
            f"/api/admin/payouts/{payout.pk}/pay/",
            {"reference": "VIR-001", "note": "ok"},
            format="json",
        )
        assert r.status_code == 200
        payout.refresh_from_db()
        assert payout.status == SellerPayout.Status.PAID

    def test_pay_unknown_payout_404(self, manager_user):
        r = _api_for(manager_user).post(
            "/api/admin/payouts/99999/pay/", {}, format="json",
        )
        assert r.status_code == 404

    def test_seller_cannot_pay(self, seller_profile):
        payout = self._create_payout(seller_profile)
        r = _api_for(seller_profile.user).post(
            f"/api/admin/payouts/{payout.pk}/pay/", {}, format="json",
        )
        assert r.status_code == 403


@pytest.mark.django_db
class TestAdminPayoutRejectView:
    def _create_payout(self, seller_profile):
        credit_seller_pending(seller_profile, Decimal("200.00"))
        move_pending_to_available(seller_profile, Decimal("200.00"))
        return create_payout_request(seller_profile, Decimal("100.00"))

    def test_manager_can_reject_with_reason(self, seller_profile, manager_user):
        payout = self._create_payout(seller_profile)
        r = _api_for(manager_user).post(
            f"/api/admin/payouts/{payout.pk}/reject/",
            {"reason": "Compte bancaire invalide"},
            format="json",
        )
        assert r.status_code == 200
        payout.refresh_from_db()
        assert payout.status == SellerPayout.Status.REJECTED

    def test_reject_without_reason_400(self, seller_profile, manager_user):
        payout = self._create_payout(seller_profile)
        r = _api_for(manager_user).post(
            f"/api/admin/payouts/{payout.pk}/reject/",
            {}, format="json",
        )
        assert r.status_code == 400

    def test_reject_unknown_payout_404(self, manager_user):
        r = _api_for(manager_user).post(
            "/api/admin/payouts/99999/reject/",
            {"reason": "test"}, format="json",
        )
        assert r.status_code == 404
