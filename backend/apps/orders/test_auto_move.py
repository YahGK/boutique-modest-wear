"""
Tests auto-move payout pending -> available a la livraison.
Le hook est dans Order.set_status() (centralise, plus dans la vue admin).
"""
from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.orders.models import Order, SubOrder
from apps.payouts.models import SellerLedgerEntry
from apps.payouts.services import credit_seller_pending, get_or_create_balance


@pytest.fixture
def manager_user(db):
    return User.objects.create_user(
        email="manager-automove@test.com", password="Str0ng!Passw0rd2026",
        role="manager", email_verified=True,
    )


def _setup_paid_order(seller_profile, client_user):
    """Cree une commande en PAIEMENT_VERIFIE + pending 90 + suborder payout 90."""
    credit_seller_pending(seller_profile, Decimal("90.00"))
    order = Order.objects.create(
        user=client_user,
        shipping_address_snapshot={"full_name": "X"},
        subtotal=Decimal("100.00"),
        total=Decimal("100.00"),
        status=Order.Status.PAIEMENT_VERIFIE,
    )
    sub = SubOrder.objects.create(
        order=order,
        seller=seller_profile,
        subtotal=Decimal("100.00"),
        total=Decimal("100.00"),
        commission_total=Decimal("10.00"),
        seller_payout_total=Decimal("90.00"),
    )
    return order, sub


@pytest.mark.django_db
class TestAutoMoveOnDelivered:
    def test_set_status_livree_triggers_auto_move(self, seller_profile, client_user):
        order, _ = _setup_paid_order(seller_profile, client_user)
        balance = get_or_create_balance(seller_profile)
        assert balance.pending_amount == Decimal("90.00")
        assert balance.available_amount == Decimal("0.00")

        order.set_status(Order.Status.LIVREE)

        balance.refresh_from_db()
        assert balance.pending_amount == Decimal("0.00")
        assert balance.available_amount == Decimal("90.00")

    def test_set_status_livree_creates_sale_available_ledger(self, seller_profile, client_user):
        order, sub = _setup_paid_order(seller_profile, client_user)
        order.set_status(Order.Status.LIVREE)
        entries = SellerLedgerEntry.objects.filter(
            seller=seller_profile,
            entry_type=SellerLedgerEntry.EntryType.SALE_AVAILABLE,
        )
        assert entries.count() == 1
        entry = entries.first()
        assert entry.amount == Decimal("90.00")
        assert entry.related_order_id == order.pk
        assert entry.related_suborder_id == sub.pk

    def test_set_status_expediee_does_not_move(self, seller_profile, client_user):
        order, _ = _setup_paid_order(seller_profile, client_user)
        balance = get_or_create_balance(seller_profile)

        order.set_status(Order.Status.EXPEDIEE)

        balance.refresh_from_db()
        assert balance.pending_amount == Decimal("90.00")
        assert balance.available_amount == Decimal("0.00")

    def test_set_status_livree_idempotent(self, seller_profile, client_user):
        """Second call to LIVREE does not double-move."""
        order, _ = _setup_paid_order(seller_profile, client_user)

        order.set_status(Order.Status.LIVREE)
        order.set_status(Order.Status.LIVREE)  # No-op

        balance = get_or_create_balance(seller_profile)
        balance.refresh_from_db()
        assert balance.available_amount == Decimal("90.00")
        assert balance.pending_amount == Decimal("0.00")

    def test_platform_suborder_ignored(self, client_user):
        """SubOrder seller=None -> pas de crash, pas de move."""
        order = Order.objects.create(
            user=client_user,
            shipping_address_snapshot={"full_name": "X"},
            subtotal=Decimal("100.00"),
            total=Decimal("100.00"),
            status=Order.Status.PAIEMENT_VERIFIE,
        )
        SubOrder.objects.create(
            order=order,
            seller=None,
            subtotal=Decimal("100.00"),
            total=Decimal("100.00"),
            commission_total=Decimal("100.00"),
            seller_payout_total=Decimal("0.00"),
        )
        order.set_status(Order.Status.LIVREE)
        order.refresh_from_db()
        assert order.status == Order.Status.LIVREE

    def test_move_payout_exception_does_not_break_status(self, seller_profile, client_user, monkeypatch):
        """If move_pending_to_available raises, status update still succeeds."""
        order, _ = _setup_paid_order(seller_profile, client_user)

        def failing_move(*args, **kwargs):
            raise ValueError("boom")

        monkeypatch.setattr(
            "apps.payouts.services.move_pending_to_available",
            failing_move,
        )

        order.set_status(Order.Status.LIVREE)  # Should NOT raise

        order.refresh_from_db()
        assert order.status == Order.Status.LIVREE
        balance = get_or_create_balance(seller_profile)
        balance.refresh_from_db()
        assert balance.pending_amount == Decimal("90.00")  # Move failed, pending kept

    def test_admin_endpoint_livree_triggers_auto_move(self, seller_profile, client_user, manager_user):
        """Integration: PATCH admin /api/admin/orders/<pk>/status/ with livree."""
        order, _ = _setup_paid_order(seller_profile, client_user)
        balance = get_or_create_balance(seller_profile)

        c = APIClient()
        c.force_authenticate(user=manager_user)
        r = c.patch(
            f"/api/admin/orders/{order.pk}/status/",
            {"status": "livree"},
            format="json",
        )
        assert r.status_code == 200

        balance.refresh_from_db()
        assert balance.pending_amount == Decimal("0.00")
        assert balance.available_amount == Decimal("90.00")
