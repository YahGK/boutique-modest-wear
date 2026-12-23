from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import User


class AdminPermissionsTests(TestCase):
    """Tests sur les permissions des endpoints admin."""

    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_user(
            username="admin-perm-test",
            email="admin-perm@test.com",
            password="test",
            role="admin",
        )
        cls.manager = User.objects.create_user(
            username="manager-perm-test",
            email="manager-perm@test.com",
            password="test",
            role="manager",
        )
        cls.client_user = User.objects.create_user(
            username="client-perm-test",
            email="client-perm@test.com",
            password="test",
            role="client",
        )
        cls.seller_user = User.objects.create_user(
            username="seller-perm-test",
            email="seller-perm@test.com",
            password="test",
            role="vendeur",
        )

    def _client_for(self, user):
        c = APIClient()
        if user:
            c.force_authenticate(user=user)
        return c

    def test_admin_can_access_dashboard(self):
        c = self._client_for(self.admin)
        r = c.get("/api/admin/dashboard/")
        self.assertEqual(r.status_code, 200)

    def test_manager_can_access_dashboard(self):
        c = self._client_for(self.manager)
        r = c.get("/api/admin/dashboard/")
        self.assertEqual(r.status_code, 200)

    def test_client_cannot_access_admin_dashboard(self):
        c = self._client_for(self.client_user)
        r = c.get("/api/admin/dashboard/")
        self.assertIn(r.status_code, (401, 403))

    def test_seller_cannot_access_admin_dashboard(self):
        c = self._client_for(self.seller_user)
        r = c.get("/api/admin/dashboard/")
        self.assertIn(r.status_code, (401, 403))

    def test_anonymous_cannot_access_admin_dashboard(self):
        c = self._client_for(None)
        r = c.get("/api/admin/dashboard/")
        self.assertIn(r.status_code, (401, 403))

    def test_admin_can_list_users(self):
        c = self._client_for(self.admin)
        r = c.get("/api/admin/users/")
        self.assertEqual(r.status_code, 200)

    def test_client_cannot_list_admin_users(self):
        c = self._client_for(self.client_user)
        r = c.get("/api/admin/users/")
        self.assertIn(r.status_code, (401, 403))