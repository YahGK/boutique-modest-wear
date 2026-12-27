"""
Fixtures pytest partagées.
Sera enrichi au fur et à mesure qu'on ajoute des tests.
"""
import pytest
from rest_framework.test import APIClient


@pytest.fixture
def api_client():
    """Client DRF non authentifié."""
    return APIClient()


@pytest.fixture
def django_client(client):
    """Alias pour le client Django standard (fourni par pytest-django)."""
    return client
