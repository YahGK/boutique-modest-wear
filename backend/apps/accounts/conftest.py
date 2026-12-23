"""Fixtures pytest pour l'app accounts."""
import pytest


@pytest.fixture(autouse=True)
def disable_throttles(settings):
    """Désactive le throttling DRF pour tous les tests (évite les faux positifs)."""
    settings.DEFAULT_THROTTLE_CLASSES = []
    settings.DEFAULT_THROTTLE_RATES = {}
