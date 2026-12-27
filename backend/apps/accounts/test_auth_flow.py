"""
Tests du flux d'authentification complet :
register, login, refresh, logout, me, password-change,
password-reset-request/confirm, verify-email.
"""
import pytest
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from rest_framework.test import APIClient

from apps.accounts.models import User, UserProfile
from apps.accounts.views import EMAIL_VERIFICATION_SALT


# =====================================================================
# Fixtures
# =====================================================================
@pytest.fixture
def valid_password():
    return "Str0ng!Passw0rd2026"


@pytest.fixture
def register_payload(valid_password):
    return {
        "email": "newuser@test.com",
        "username": "newuser",
        "phone": "+25377000000",
        "password": valid_password,
        "password_confirm": valid_password,
    }


@pytest.fixture
def active_user(db, valid_password):
    return User.objects.create_user(
        email="active@test.com",
        password=valid_password,
        role="client",
        email_verified=True,
    )


@pytest.fixture
def api_anon():
    return APIClient()


def _login(api_client, email, password):
    """Helper : login et retourne (access, refresh_value)."""
    r = api_client.post(
        "/api/auth/login/",
        {"email": email, "password": password},
        format="json",
    )
    assert r.status_code == 200, f"login failed: {r.status_code} {r.data}"
    return r.data["access"], r.cookies["refresh_token"].value


# =====================================================================
# REGISTER
# =====================================================================
@pytest.mark.django_db
class TestRegister:
    def test_register_valid_creates_user_and_profile(self, api_anon, register_payload, mailoutbox):
        r = api_anon.post("/api/auth/register/", register_payload, format="json")
        assert r.status_code == 201
        assert r.data["email"] == "newuser@test.com"
        assert r.data["role"] == "client"
        assert r.data["email_verified"] is False
        user = User.objects.get(email="newuser@test.com")
        assert UserProfile.objects.filter(user=user).exists()
        # Vérification email envoyé
        assert len(mailoutbox) == 1
        assert "Vérifiez" in mailoutbox[0].subject

    def test_register_username_defaults_to_email(self, api_anon, register_payload):
        register_payload["username"] = ""
        r = api_anon.post("/api/auth/register/", register_payload, format="json")
        assert r.status_code == 201
        user = User.objects.get(email="newuser@test.com")
        assert user.username == "newuser@test.com"

    def test_register_password_mismatch(self, api_anon, register_payload):
        register_payload["password_confirm"] = "DifferentPass123!"
        r = api_anon.post("/api/auth/register/", register_payload, format="json")
        assert r.status_code == 400
        assert "password_confirm" in r.data

    def test_register_weak_password(self, api_anon, register_payload):
        register_payload["password"] = "123"
        register_payload["password_confirm"] = "123"
        r = api_anon.post("/api/auth/register/", register_payload, format="json")
        assert r.status_code == 400

    def test_register_duplicate_email(self, api_anon, register_payload, active_user):
        register_payload["email"] = "active@test.com"
        r = api_anon.post("/api/auth/register/", register_payload, format="json")
        assert r.status_code == 400
        assert "email" in r.data

    def test_register_duplicate_email_case_insensitive(self, api_anon, register_payload, active_user):
        register_payload["email"] = "ACTIVE@test.com"
        r = api_anon.post("/api/auth/register/", register_payload, format="json")
        assert r.status_code == 400

    def test_register_email_lowercased(self, api_anon, register_payload):
        register_payload["email"] = "MiXeD@TEST.com"
        r = api_anon.post("/api/auth/register/", register_payload, format="json")
        assert r.status_code == 201
        assert User.objects.filter(email="mixed@test.com").exists()


# =====================================================================
# LOGIN
# =====================================================================
@pytest.mark.django_db
class TestLogin:
    def test_login_valid_returns_access_and_user(self, api_anon, active_user, valid_password):
        r = api_anon.post(
            "/api/auth/login/",
            {"email": "active@test.com", "password": valid_password},
            format="json",
        )
        assert r.status_code == 200
        assert "access" in r.data
        assert "user" in r.data
        assert r.data["user"]["email"] == "active@test.com"

    def test_login_no_refresh_in_body(self, api_anon, active_user, valid_password):
        """Le refresh ne doit PAS apparaître dans le body (uniquement cookie httpOnly)."""
        r = api_anon.post(
            "/api/auth/login/",
            {"email": "active@test.com", "password": valid_password},
            format="json",
        )
        assert r.status_code == 200
        assert "refresh" not in r.data

    def test_login_sets_refresh_cookie_httponly(self, api_anon, active_user, valid_password):
        r = api_anon.post(
            "/api/auth/login/",
            {"email": "active@test.com", "password": valid_password},
            format="json",
        )
        assert "refresh_token" in r.cookies
        morsel = r.cookies["refresh_token"]
        assert morsel["httponly"] is True
        # La valeur est un JWT
        assert morsel.value and len(morsel.value) > 50

    def test_login_wrong_password(self, api_anon, active_user):
        r = api_anon.post(
            "/api/auth/login/",
            {"email": "active@test.com", "password": "wrong"},
            format="json",
        )
        assert r.status_code == 401

    def test_login_unknown_email(self, api_anon, db):
        r = api_anon.post(
            "/api/auth/login/",
            {"email": "nobody@test.com", "password": "anything"},
            format="json",
        )
        assert r.status_code == 401

    def test_login_inactive_user(self, api_anon, valid_password, db):
        u = User.objects.create_user(email="inactive@test.com", password=valid_password)
        u.is_active = False
        u.save()
        r = api_anon.post(
            "/api/auth/login/",
            {"email": "inactive@test.com", "password": valid_password},
            format="json",
        )
        assert r.status_code == 401


# =====================================================================
# REFRESH
# =====================================================================
@pytest.mark.django_db
class TestRefresh:
    def test_refresh_with_cookie_returns_new_access(self, api_anon, active_user, valid_password):
        _, refresh_value = _login(api_anon, "active@test.com", valid_password)
        api_anon.cookies["refresh_token"] = refresh_value
        r = api_anon.post("/api/auth/refresh/", {}, format="json")
        assert r.status_code == 200
        assert "access" in r.data

    def test_refresh_rotates_cookie(self, api_anon, active_user, valid_password):
        """ROTATE_REFRESH_TOKENS=True -> nouveau cookie à chaque refresh."""
        _, old_refresh = _login(api_anon, "active@test.com", valid_password)
        api_anon.cookies["refresh_token"] = old_refresh
        r = api_anon.post("/api/auth/refresh/", {}, format="json")
        assert r.status_code == 200
        new_refresh = r.cookies["refresh_token"].value
        assert new_refresh != old_refresh

    def test_refresh_without_cookie(self, api_anon, db):
        r = api_anon.post("/api/auth/refresh/", {}, format="json")
        assert r.status_code == 401
        assert "manquant" in str(r.data).lower()

    def test_refresh_with_invalid_cookie(self, api_anon, db):
        api_anon.cookies["refresh_token"] = "not.a.valid.token"
        r = api_anon.post("/api/auth/refresh/", {}, format="json")
        assert r.status_code == 401


# =====================================================================
# LOGOUT
# =====================================================================
@pytest.mark.django_db
class TestLogout:
    def test_logout_clears_cookie(self, api_anon, active_user, valid_password):
        _, refresh_value = _login(api_anon, "active@test.com", valid_password)
        api_anon.cookies["refresh_token"] = refresh_value
        r = api_anon.post("/api/auth/logout/", {}, format="json")
        assert r.status_code == 200
        # Le cookie est effacé (max-age=0 ou valeur vide)
        if "refresh_token" in r.cookies:
            morsel = r.cookies["refresh_token"]
            assert morsel["max-age"] == 0 or morsel.value == ""

    def test_logout_without_cookie_ok(self, api_anon, db):
        """Logout sans cookie = 200 (idempotent)."""
        r = api_anon.post("/api/auth/logout/", {}, format="json")
        assert r.status_code == 200


# =====================================================================
# ME
# =====================================================================
@pytest.mark.django_db
class TestMe:
    def test_me_anonymous(self, api_anon, db):
        r = api_anon.get("/api/auth/me/")
        assert r.status_code == 401

    def test_me_authenticated(self, api_anon, active_user, valid_password):
        access, _ = _login(api_anon, "active@test.com", valid_password)
        api_anon.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        r = api_anon.get("/api/auth/me/")
        assert r.status_code == 200
        assert r.data["email"] == "active@test.com"


# =====================================================================
# PASSWORD CHANGE
# =====================================================================
@pytest.mark.django_db
class TestPasswordChange:
    def _auth(self, api_anon, valid_password):
        access, _ = _login(api_anon, "active@test.com", valid_password)
        api_anon.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

    def test_change_valid(self, api_anon, active_user, valid_password):
        self._auth(api_anon, valid_password)
        new_pw = "NewStr0ng!Pass2026"
        r = api_anon.post(
            "/api/auth/password-change/",
            {
                "old_password": valid_password,
                "new_password": new_pw,
                "new_password_confirm": new_pw,
            },
            format="json",
        )
        assert r.status_code == 200
        active_user.refresh_from_db()
        assert active_user.check_password(new_pw)

    def test_change_wrong_old(self, api_anon, active_user, valid_password):
        self._auth(api_anon, valid_password)
        r = api_anon.post(
            "/api/auth/password-change/",
            {
                "old_password": "wrong",
                "new_password": "NewStr0ng!Pass2026",
                "new_password_confirm": "NewStr0ng!Pass2026",
            },
            format="json",
        )
        assert r.status_code == 400
        assert "old_password" in r.data

    def test_change_mismatch(self, api_anon, active_user, valid_password):
        self._auth(api_anon, valid_password)
        r = api_anon.post(
            "/api/auth/password-change/",
            {
                "old_password": valid_password,
                "new_password": "NewStr0ng!Pass2026",
                "new_password_confirm": "Different",
            },
            format="json",
        )
        assert r.status_code == 400

    def test_change_anonymous(self, api_anon, db):
        r = api_anon.post(
            "/api/auth/password-change/",
            {
                "old_password": "x",
                "new_password": "y",
                "new_password_confirm": "y",
            },
            format="json",
        )
        assert r.status_code == 401


# =====================================================================
# PASSWORD RESET (request)
# =====================================================================
@pytest.mark.django_db
class TestPasswordResetRequest:
    def test_request_existing_email_sends_mail(self, api_anon, active_user, mailoutbox):
        r = api_anon.post(
            "/api/auth/password-reset/",
            {"email": "active@test.com"},
            format="json",
        )
        assert r.status_code == 200
        assert len(mailoutbox) == 1
        assert "Réinitialisation" in mailoutbox[0].subject

    def test_request_unknown_email_neutral_response(self, api_anon, db, mailoutbox):
        """Ne pas révéler l'existence du compte : même réponse 200, pas d'email."""
        r = api_anon.post(
            "/api/auth/password-reset/",
            {"email": "nobody@test.com"},
            format="json",
        )
        assert r.status_code == 200
        assert len(mailoutbox) == 0

    def test_request_empty_email(self, api_anon, db):
        r = api_anon.post("/api/auth/password-reset/", {"email": ""}, format="json")
        assert r.status_code == 400


# =====================================================================
# PASSWORD RESET (confirm)
# =====================================================================
@pytest.mark.django_db
class TestPasswordResetConfirm:
    def test_confirm_valid(self, api_anon, active_user):
        uid = active_user.pk
        token = default_token_generator.make_token(active_user)
        new_pw = "ResetStr0ng!Pass2026"
        r = api_anon.post(
            "/api/auth/password-reset/confirm/",
            {"uid": uid, "token": token, "new_password": new_pw},
            format="json",
        )
        assert r.status_code == 200
        active_user.refresh_from_db()
        assert active_user.check_password(new_pw)

    def test_confirm_invalid_token(self, api_anon, active_user):
        r = api_anon.post(
            "/api/auth/password-reset/confirm/",
            {"uid": active_user.pk, "token": "badtoken", "new_password": "Xxxx!1234Yyyy"},
            format="json",
        )
        assert r.status_code == 400

    def test_confirm_unknown_uid(self, api_anon, db):
        r = api_anon.post(
            "/api/auth/password-reset/confirm/",
            {"uid": 99999, "token": "x", "new_password": "Xxxx!1234Yyyy"},
            format="json",
        )
        assert r.status_code == 400

    def test_confirm_missing_fields(self, api_anon, db):
        r = api_anon.post("/api/auth/password-reset/confirm/", {}, format="json")
        assert r.status_code == 400


# =====================================================================
# VERIFY EMAIL
# =====================================================================
@pytest.mark.django_db
class TestVerifyEmail:
    def _make_token(self, user):
        return signing.dumps(user.pk, salt=EMAIL_VERIFICATION_SALT)

    def test_verify_valid(self, api_anon, active_user):
        active_user.email_verified = False
        active_user.save()
        token = self._make_token(active_user)
        r = api_anon.post("/api/auth/verify-email/", {"token": token}, format="json")
        assert r.status_code == 200
        active_user.refresh_from_db()
        assert active_user.email_verified is True

    def test_verify_invalid_token(self, api_anon, db):
        r = api_anon.post("/api/auth/verify-email/", {"token": "garbage"}, format="json")
        assert r.status_code == 400

    def test_verify_missing_token(self, api_anon, db):
        r = api_anon.post("/api/auth/verify-email/", {}, format="json")
        assert r.status_code == 400

    def test_verify_unknown_user(self, api_anon, db):
        token = signing.dumps(99999, salt=EMAIL_VERIFICATION_SALT)
        r = api_anon.post("/api/auth/verify-email/", {"token": token}, format="json")
        assert r.status_code == 400

    def test_verify_idempotent(self, api_anon, active_user):
        active_user.email_verified = True
        active_user.save()
        token = self._make_token(active_user)
        r = api_anon.post("/api/auth/verify-email/", {"token": token}, format="json")
        assert r.status_code == 200
