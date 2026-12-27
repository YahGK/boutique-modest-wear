"""Tests unitaires des classes de permission (sans HTTP)."""
from types import SimpleNamespace

import pytest

from apps.accounts.models import User
from apps.accounts.permissions import (
    IsAdmin, IsManager, IsClient, IsOwnerOrAdmin, IsSuperAdmin,
)


def _req(user):
    """Fake request avec attribut .user."""
    return SimpleNamespace(user=user)


def _anon():
    return SimpleNamespace(user=SimpleNamespace(is_authenticated=False))


@pytest.mark.django_db
class TestIsAdmin:
    def test_allows_admin_role(self):
        u = User.objects.create_user(email="a@t.com", password="x", role="admin")
        assert IsAdmin().has_permission(_req(u), None) is True

    def test_allows_super_admin(self):
        u = User.objects.create_user(email="sa@t.com", password="x", role="super_admin")
        assert IsAdmin().has_permission(_req(u), None) is True

    def test_allows_superuser_flag(self):
        u = User.objects.create_user(
            email="su@t.com", password="x", role="client", is_superuser=True
        )
        assert IsAdmin().has_permission(_req(u), None) is True

    def test_denies_manager(self):
        u = User.objects.create_user(email="m@t.com", password="x", role="manager")
        assert IsAdmin().has_permission(_req(u), None) is False

    def test_denies_client(self):
        u = User.objects.create_user(email="c@t.com", password="x", role="client")
        assert IsAdmin().has_permission(_req(u), None) is False

    def test_denies_vendeur(self):
        u = User.objects.create_user(email="v@t.com", password="x", role="vendeur")
        assert IsAdmin().has_permission(_req(u), None) is False

    def test_denies_anonymous(self):
        assert IsAdmin().has_permission(_anon(), None) is False


@pytest.mark.django_db
class TestIsManager:
    @pytest.mark.parametrize("role", ["manager", "admin", "super_admin"])
    def test_allows_management_roles(self, role):
        u = User.objects.create_user(email=f"{role}@t.com", password="x", role=role)
        assert IsManager().has_permission(_req(u), None) is True

    @pytest.mark.parametrize("role", ["client", "vendeur"])
    def test_denies_non_management(self, role):
        u = User.objects.create_user(email=f"{role}@t.com", password="x", role=role)
        assert IsManager().has_permission(_req(u), None) is False

    def test_denies_anonymous(self):
        assert IsManager().has_permission(_anon(), None) is False


@pytest.mark.django_db
class TestIsClient:
    def test_allows_client(self):
        u = User.objects.create_user(email="c@t.com", password="x", role="client")
        assert IsClient().has_permission(_req(u), None) is True

    @pytest.mark.parametrize("role", ["vendeur", "manager", "admin", "super_admin"])
    def test_denies_others(self, role):
        u = User.objects.create_user(email=f"{role}@t.com", password="x", role=role)
        assert IsClient().has_permission(_req(u), None) is False

    def test_denies_anonymous(self):
        assert IsClient().has_permission(_anon(), None) is False


@pytest.mark.django_db
class TestIsSuperAdmin:
    def test_allows_super_admin(self):
        u = User.objects.create_user(email="sa@t.com", password="x", role="super_admin")
        assert IsSuperAdmin().has_permission(_req(u), None) is True

    @pytest.mark.parametrize("role", ["admin", "manager", "client", "vendeur"])
    def test_denies_others(self, role):
        u = User.objects.create_user(email=f"{role}@t.com", password="x", role=role)
        assert IsSuperAdmin().has_permission(_req(u), None) is False

    def test_denies_superuser_flag_without_role(self):
        """is_superuser=True ne donne PAS accès à super_admin."""
        u = User.objects.create_user(
            email="su@t.com", password="x", role="admin", is_superuser=True
        )
        assert IsSuperAdmin().has_permission(_req(u), None) is False

    def test_denies_anonymous(self):
        assert IsSuperAdmin().has_permission(_anon(), None) is False


@pytest.mark.django_db
class TestIsOwnerOrAdmin:
    def test_admin_can_access_any_object(self):
        admin = User.objects.create_user(email="a@t.com", password="x", role="admin")
        obj = SimpleNamespace(user=None)
        assert IsOwnerOrAdmin().has_object_permission(_req(admin), None, obj) is True

    def test_owner_can_access_via_user_attr(self):
        owner = User.objects.create_user(email="o@t.com", password="x")
        obj = SimpleNamespace(user=owner)
        assert IsOwnerOrAdmin().has_object_permission(_req(owner), None, obj) is True

    def test_owner_can_access_via_owner_attr(self):
        owner = User.objects.create_user(email="o2@t.com", password="x")
        obj = SimpleNamespace(owner=owner)
        assert IsOwnerOrAdmin().has_object_permission(_req(owner), None, obj) is True

    def test_other_user_denied(self):
        owner = User.objects.create_user(email="o3@t.com", password="x")
        other = User.objects.create_user(email="x@t.com", password="x")
        obj = SimpleNamespace(user=owner)
        assert IsOwnerOrAdmin().has_object_permission(_req(other), None, obj) is False

    def test_user_can_access_self(self):
        u = User.objects.create_user(email="s@t.com", password="x")
        assert IsOwnerOrAdmin().has_object_permission(_req(u), None, u) is True

    def test_anonymous_denied(self):
        obj = SimpleNamespace(user=None)
        assert IsOwnerOrAdmin().has_object_permission(_anon(), None, obj) is False
