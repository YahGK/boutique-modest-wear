from decimal import Decimal
from unittest.mock import Mock, patch

from django.test import SimpleTestCase

from apps.orders.models import Order
from apps.payments.models import PaymentProof
from apps.payments import services


class _DummyOrder:
    def __init__(self, status):
        self.status = status
        self.saved = False

    def save(self, *args, **kwargs):
        self.saved = True


class _DummyProof:
    def __init__(self, order, status=PaymentProof.Status.EN_ATTENTE):
        self.status = status
        self.payment = type("Payment", (), {"order": order})()
        self.verified_by = None
        self.verified_at = None
        self.rejection_reason = ""
        self.saved = False

    def save(self, *args, **kwargs):
        self.saved = True


class PaymentProofServiceTests(SimpleTestCase):
    def setUp(self):
        self.user = Mock()

    @patch("apps.orders.models.OrderStatusHistory.objects.create")
    @patch("apps.payments.services._get_commission_rate", return_value=Decimal("0.10"))
    @patch("apps.payments.services._iter_suborders", return_value=[])
    def test_accept_marks_proof_and_order(self, _iter_suborders, _rate, _history):
        order = _DummyOrder(Order.Status.PREUVE_ENVOYEE)
        proof = _DummyProof(order)

        services.accept_payment_proof.__wrapped__(
            proof, by_user=self.user, note="Test accept"
        )

        self.assertEqual(proof.status, PaymentProof.Status.ACCEPTE)
        self.assertTrue(proof.saved)
        self.assertEqual(order.status, Order.Status.PAIEMENT_VERIFIE)
        self.assertTrue(order.saved)

    @patch("apps.orders.models.OrderStatusHistory.objects.create")
    def test_refuse_marks_proof_and_returns_order_to_payment_pending(self, _history):
        order = _DummyOrder(Order.Status.PREUVE_ENVOYEE)
        proof = _DummyProof(order)

        services.refuse_payment_proof.__wrapped__(
            proof, by_user=self.user, reason="Preuve illisible"
        )

        self.assertEqual(proof.status, PaymentProof.Status.REFUSE)
        self.assertEqual(proof.rejection_reason, "Preuve illisible")
        self.assertTrue(proof.saved)
        self.assertEqual(order.status, Order.Status.EN_ATTENTE_PAIEMENT)
        self.assertTrue(order.saved)

    def test_refuse_requires_a_reason(self):
        order = _DummyOrder(Order.Status.PREUVE_ENVOYEE)
        proof = _DummyProof(order)

        with self.assertRaisesMessage(
            ValueError, "Un motif de refus est obligatoire."
        ):
            services.refuse_payment_proof.__wrapped__(
                proof, by_user=self.user, reason="   "
            )

        self.assertFalse(proof.saved)
        self.assertFalse(order.saved)

    def test_already_processed_proof_cannot_be_accepted(self):
        order = _DummyOrder(Order.Status.PAIEMENT_VERIFIE)
        proof = _DummyProof(order, status=PaymentProof.Status.ACCEPTE)

        with self.assertRaisesMessage(
            ValueError, "Cette preuve a deja ete traitee."
        ):
            services.accept_payment_proof.__wrapped__(proof, by_user=self.user)

        self.assertFalse(proof.saved)
        self.assertFalse(order.saved)