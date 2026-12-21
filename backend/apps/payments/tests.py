from unittest.mock import Mock, patch

from django.test import SimpleTestCase

from apps.orders.models import Order
from apps.payments.models import PaymentProof
from apps.payments.services import accept_payment_proof, refuse_payment_proof


class PaymentProofServiceTests(SimpleTestCase):
    def setUp(self):
        self.user = Mock()
        self.proof = Mock(pk=10)
        self.locked_proof = Mock(status=PaymentProof.Status.EN_ATTENTE)
        self.locked_proof.payment.order_id = 25
        self.order = Mock(status=Order.Status.PREUVE_ENVOYEE)

    def _mock_managers(self, proof_manager, order_manager):
        proof_manager.select_for_update.return_value.select_related.return_value.get.return_value = (
            self.locked_proof
        )
        order_manager.select_for_update.return_value.get.return_value = self.order

    @patch("apps.payments.services.create_commissions_for_order")
    @patch("apps.payments.services.Order.objects")
    @patch("apps.payments.services.PaymentProof.objects")
    def test_accept_marks_proof_and_order_and_creates_commissions(
        self, proof_manager, order_manager, create_commissions
    ):
        self._mock_managers(proof_manager, order_manager)

        # Call the undecorated function: transaction handling is covered by
        # Django's atomic decorator; this unit test focuses on service logic.
        accept_payment_proof.__wrapped__(self.proof, by_user=self.user)

        self.locked_proof.accept.assert_called_once_with(by_user=self.user)
        self.order.set_status.assert_called_once_with(
            Order.Status.PAIEMENT_VERIFIE,
            by_user=self.user,
            note="Preuve de paiement acceptee.",
        )
        create_commissions.assert_called_once_with(self.order)

    @patch("apps.payments.services.Order.objects")
    @patch("apps.payments.services.PaymentProof.objects")
    def test_refuse_marks_proof_and_returns_order_to_payment_pending(
        self, proof_manager, order_manager
    ):
        self._mock_managers(proof_manager, order_manager)

        refuse_payment_proof.__wrapped__(
            self.proof, by_user=self.user, reason="Preuve illisible"
        )

        self.locked_proof.refuse.assert_called_once_with(
            by_user=self.user, reason="Preuve illisible"
        )
        self.order.set_status.assert_called_once_with(
            Order.Status.EN_ATTENTE_PAIEMENT,
            by_user=self.user,
            note="Preuve de paiement refusee : Preuve illisible",
        )

    @patch("apps.payments.services.Order.objects")
    @patch("apps.payments.services.PaymentProof.objects")
    def test_refuse_requires_a_reason(self, proof_manager, order_manager):
        with self.assertRaisesMessage(ValueError, "Le motif de refus est obligatoire."):
            refuse_payment_proof.__wrapped__(
                self.proof, by_user=self.user, reason="   "
            )

        proof_manager.select_for_update.assert_not_called()
        order_manager.select_for_update.assert_not_called()

    @patch("apps.payments.services.Order.objects")
    @patch("apps.payments.services.PaymentProof.objects")
    def test_already_processed_proof_cannot_be_accepted(
        self, proof_manager, order_manager
    ):
        self.locked_proof.status = PaymentProof.Status.ACCEPTE
        self._mock_managers(proof_manager, order_manager)

        with self.assertRaisesMessage(ValueError, "Cette preuve a deja ete traitee."):
            accept_payment_proof.__wrapped__(self.proof, by_user=self.user)

        self.locked_proof.accept.assert_not_called()
        self.order.set_status.assert_not_called()
