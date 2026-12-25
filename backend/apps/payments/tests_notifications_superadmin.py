from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from rest_framework.test import APIClient
from django.test import TestCase

from apps.orders.models import Order
from apps.payments.models import Payment, PaymentProof
from apps.notifications.models import Notification


class SuperAdminReceivesProofNotificationTest(TestCase):
    def test_super_admin_receives_notification(self):
        User = get_user_model()
        super_admin = User.objects.create_user(
            email="super-test@boutique.test", password="Test123!Pass",
            role=User.Role.SUPER_ADMIN, is_active=True,
        )
        customer = User.objects.create_user(
            email="client-notif@boutique.test", password="Test123!Pass",
        )
        order = Order.objects.create(user=customer, total="100.00", currency="FDJ")
        Payment.objects.create(order=order, method=Payment.Method.VIREMENT, amount="100.00")

        client = APIClient()
        client.force_authenticate(user=customer)
        f = ContentFile(b"test-proof")
        f.name = "proof.jpg"
        r = client.post(
            f"/api/payments/orders/{order.number}/proofs/",
            {"file": f, "note": "test"},
            format="multipart",
        )
        self.assertIn(r.status_code, (200, 201), r.content[:200])

        notifs = Notification.objects.filter(user=super_admin)
        self.assertTrue(notifs.exists(), "super_admin doit recevoir une notification")
