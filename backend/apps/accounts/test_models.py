"""Tests des modèles User / UserManager / MeasurementProfile."""
import pytest
from django.db import IntegrityError

from apps.accounts.models import User, MeasurementProfile


@pytest.mark.django_db
class TestUserManager:
    def test_create_user_hashes_password(self):
        u = User.objects.create_user(email="a@test.com", password="pw")
        assert u.check_password("pw")
        assert u.password != "pw"  # not plaintext

    def test_create_user_defaults(self):
        u = User.objects.create_user(email="d@test.com", password="pw")
        assert u.role == User.Role.CLIENT
        assert u.email_verified is False
        assert u.is_suspended is False
        assert u.is_active is True
        assert u.username == "d@test.com"  # default = email

    def test_create_user_requires_email(self):
        with pytest.raises(ValueError, match="email"):
            User.objects.create_user(email="", password="pw")

    def test_create_user_normalizes_email_domain_only(self):
        u = User.objects.create_user(email="MiXeD@TeSt.CoM", password="pw")
        assert u.email == "MiXeD@test.com"  # local preserved, domain lowercased

    def test_create_superuser_sets_flags(self):
        u = User.objects.create_superuser(email="s@test.com", password="pw")
        assert u.is_staff is True
        assert u.is_superuser is True
        assert u.role == User.Role.ADMIN


@pytest.mark.django_db
class TestUserRoles:
    @pytest.mark.parametrize("role", [
        User.Role.CLIENT, User.Role.VENDEUR, User.Role.MANAGER,
        User.Role.ADMIN, User.Role.SUPER_ADMIN,
    ])
    def test_role_stored_correctly(self, role):
        u = User.objects.create_user(email=f"{role}@test.com", password="pw", role=role)
        assert u.role == role

    def test_client_properties(self):
        u = User.objects.create_user(email="c@test.com", password="pw", role="client")
        assert u.is_client is True
        assert u.is_vendeur is False
        assert u.is_manager is False
        assert u.is_admin is False
        assert u.is_super_admin is False

    def test_vendeur_properties(self):
        u = User.objects.create_user(email="v@test.com", password="pw", role="vendeur")
        assert u.is_vendeur is True
        assert u.is_client is False
        assert u.is_admin is False

    def test_manager_properties(self):
        u = User.objects.create_user(email="m@test.com", password="pw", role="manager")
        assert u.is_manager is True
        assert u.is_admin is False

    def test_admin_properties(self):
        u = User.objects.create_user(email="a@test.com", password="pw", role="admin")
        assert u.is_admin is True
        assert u.is_super_admin is False

    def test_super_admin_is_also_admin(self):
        """super_admin est hiérarchiquement admin."""
        u = User.objects.create_user(email="sa@test.com", password="pw", role="super_admin")
        assert u.is_admin is True
        assert u.is_super_admin is True

    def test_superuser_flag_bypasses_role(self):
        """is_superuser=True + role=client -> is_admin True (bypass Django)."""
        u = User.objects.create_user(
            email="su@test.com", password="pw", role="client", is_superuser=True
        )
        assert u.is_admin is True
        assert u.is_super_admin is False  # is_superuser != role super_admin


@pytest.mark.django_db
class TestUserUniqueness:
    def test_email_unique(self):
        User.objects.create_user(email="dup@test.com", password="pw")
        with pytest.raises(IntegrityError):
            User.objects.create_user(email="dup@test.com", password="pw")


@pytest.mark.django_db
class TestMeasurementProfileSnapshot:
    def test_snapshot_contains_all_expected_keys(self):
        u = User.objects.create_user(email="snap@test.com", password="pw")
        mp = MeasurementProfile.objects.create(
            user=u, name="Moi",
            height_cm=170, chest_cm=90, waist_cm=75, hips_cm=95,
            shoulder_width_cm=40, sleeve_length_cm=60,
        )
        snap = mp.as_snapshot()
        expected = {
            "profile_id", "profile_name", "is_child",
            "height_cm", "chest_cm", "waist_cm", "hips_cm",
            "shoulder_width_cm", "sleeve_length_cm",
            "child_age", "child_height_cm",
        }
        assert set(snap.keys()) == expected

    def test_snapshot_converts_decimal_to_float(self):
        u = User.objects.create_user(email="snap2@test.com", password="pw")
        mp = MeasurementProfile.objects.create(user=u, name="X", height_cm=170)
        snap = mp.as_snapshot()
        assert snap["height_cm"] == 170.0
        assert isinstance(snap["height_cm"], float)
        assert snap["chest_cm"] is None  # null preserved

    def test_snapshot_includes_profile_id_and_name(self):
        u = User.objects.create_user(email="snap3@test.com", password="pw")
        mp = MeasurementProfile.objects.create(user=u, name="Sport")
        snap = mp.as_snapshot()
        assert snap["profile_id"] == mp.pk
        assert snap["profile_name"] == "Sport"
