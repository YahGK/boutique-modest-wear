from decimal import Decimal

from django.test import TestCase
from django.contrib.auth import get_user_model

from apps.accounts.models import User
from apps.sellers.models import SellerProfile
from apps.payouts.models import SellerBalance, SellerLedgerEntry
from apps.payouts.services import (
    get_or_create_balance,
    credit_seller_pending,
    move_pending_to_available,
)


class AutoMovePayoutTests(TestCase):
    """Tests sur le flux pending → available (auto-move à la livraison)."""

    @classmethod
    def setUpTestData(cls):
        cls.seller_user = User.objects.create_user(
            username="test-seller-payout",
            email="seller-payout@test.com",
            password="test",
            role="vendeur",
        )
        cls.seller = SellerProfile.objects.create(
            user=cls.seller_user,
            commercial_name="Payout Test Store",
            status="active",
        )

    def setUp(self):
        # Reset balance à 0 pour chaque test
        SellerBalance.objects.filter(seller=self.seller).delete()

    def test_credit_seller_pending_increases_pending(self):
        balance = get_or_create_balance(self.seller)
        self.assertEqual(balance.pending_amount, Decimal("0.00"))

        credit_seller_pending(self.seller, Decimal("450"), note="Test credit")

        balance.refresh_from_db()
        self.assertEqual(balance.pending_amount, Decimal("450.00"))
        self.assertEqual(balance.available_amount, Decimal("0.00"))

    def test_move_pending_to_available_transfers_amount(self):
        # Setup : crédit pending de 450
        credit_seller_pending(self.seller, Decimal("450"), note="Vente")
        balance = get_or_create_balance(self.seller)
        self.assertEqual(balance.pending_amount, Decimal("450.00"))

        # Action : auto-move à la livraison
        move_pending_to_available(self.seller, Decimal("450"), note="Livraison")

        balance.refresh_from_db()
        self.assertEqual(balance.pending_amount, Decimal("0.00"))
        self.assertEqual(balance.available_amount, Decimal("450.00"))

    def test_move_pending_partial_leaves_remaining_pending(self):
        # Setup : 2 ventes → 900 en pending
        credit_seller_pending(self.seller, Decimal("450"), note="Vente 1")
        credit_seller_pending(self.seller, Decimal("450"), note="Vente 2")
        balance = get_or_create_balance(self.seller)
        self.assertEqual(balance.pending_amount, Decimal("900.00"))

        # Action : une seule livraison → 450 bougent
        move_pending_to_available(self.seller, Decimal("450"), note="Livraison 1")

        balance.refresh_from_db()
        self.assertEqual(balance.pending_amount, Decimal("450.00"))
        self.assertEqual(balance.available_amount, Decimal("450.00"))

    def test_ledger_has_both_entries(self):
        credit_seller_pending(self.seller, Decimal("450"), note="Vente")
        move_pending_to_available(self.seller, Decimal("450"), note="Livraison")

        entries = SellerLedgerEntry.objects.filter(seller=self.seller)
        types = list(entries.values_list("entry_type", flat=True))
        self.assertIn("sale_pending", types)
        self.assertIn("sale_available", types)