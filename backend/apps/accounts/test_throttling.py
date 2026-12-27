"""
Tests end-to-end du throttling DRF.

Le disable_throttles (conftest.py) desactive le throttling par defaut.
Ces tests sont marques @pytest.mark.throttle pour y echapper et le reactiver.
"""
import pytest
from django.core.cache import cache


@pytest.fixture(autouse=True)
def _set_rates_for_throttle_tests():
    """Patche les THROTTLE_RATES directement sur les classes DRF.

    DRF capture THROTTLE_RATES = api_settings.DEFAULT_THROTTLE_RATES au
    moment de la definition de la classe. Modifier settings ne suffit pas.
    """
    from rest_framework.throttling import (
        AnonRateThrottle, UserRateThrottle, ScopedRateThrottle,
    )
    rates = {
        "anon": "60/min",
        "user": "300/min",
        "login": "5/min",
        "register": "3/min",
        "password_reset": "3/min",
        "password_reset_confirm": "5/min",
        "verify_email": "10/min",
        "contact": "5/min",
    }
    original = {}
    for cls in (AnonRateThrottle, UserRateThrottle, ScopedRateThrottle):
        original[cls] = cls.THROTTLE_RATES
        cls.THROTTLE_RATES = rates
    cache.clear()
    yield
    for cls, orig in original.items():
        cls.THROTTLE_RATES = orig
    cache.clear()


@pytest.mark.throttle
@pytest.mark.django_db
class TestLoginThrottle:
    def test_login_throttled_after_5_attempts(self, api_client):
        for i in range(5):
            r = api_client.post(
                "/api/auth/login/",
                {"email": "x@x.com", "password": "wrong"},
                format="json",
            )
            assert r.status_code == 401, f"attempt {i+1}: {r.status_code}"
        r = api_client.post(
            "/api/auth/login/",
            {"email": "x@x.com", "password": "wrong"},
            format="json",
        )
        assert r.status_code == 429


@pytest.mark.throttle
@pytest.mark.django_db
class TestRegisterThrottle:
    def test_register_throttled_after_3_attempts(self, api_client):
        for i in range(3):
            r = api_client.post(
                "/api/auth/register/",
                {
                    "email": f"x{i}@x.com",
                    "password": "Str0ng!Passw0rd2026",
                    "password_confirm": "Str0ng!Passw0rd2026",
                },
                format="json",
            )
            assert r.status_code in (201, 400), f"attempt {i+1}: {r.status_code}"
        r = api_client.post(
            "/api/auth/register/",
            {
                "email": "x9@x.com",
                "password": "Str0ng!Passw0rd2026",
                "password_confirm": "Str0ng!Passw0rd2026",
            },
            format="json",
        )
        assert r.status_code == 429


@pytest.mark.throttle
@pytest.mark.django_db
class TestContactThrottle:
    def test_contact_throttled_after_5_attempts(self, api_client):
        payload = {
            "name": "x", "email": "x@x.com", "subject": "s",
            "message": "Ceci est un message assez long pour passer.",
        }
        for i in range(5):
            r = api_client.post("/api/contact/messages/", payload, format="json")
            assert r.status_code in (201, 400), f"attempt {i+1}: {r.status_code}"
        r = api_client.post("/api/contact/messages/", payload, format="json")
        assert r.status_code == 429
