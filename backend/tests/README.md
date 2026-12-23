# Tests — Modest Wear backend

## Lancer les tests

    pytest -q

## Par groupe

    pytest apps/accounts/ -v
    pytest apps/orders/ -v
    pytest apps/payments/ -v
    pytest apps/products/ -v
    pytest apps/payouts/ -v
    pytest apps/contact/ -v
    pytest apps/reviews/ -v

## Avec couverture

    pytest --cov=apps --cov-report=html --cov-report=term-missing
    # ouvrir htmlcov/index.html

## Conventions

- Fichiers : apps/<app>/test_<topic>.py (plats, à côté de tests.py historique)
- Fixtures partagées : backend/conftest.py (racine)
- DB : @pytest.mark.django_db obligatoire
- Settings : config.settings.development (pytest.ini)

## Fixtures disponibles (backend/conftest.py)

- client_user, vendeur_user, seller_profile
- size_adulte, size_enfant, color_noir
- product_seller, product_platform, product_custom_measures
- address_client
- api_client, auth_client

## Regles critiques couvertes (cahier §21)

- #1 Preuves de paiement protegees : test_proofs_extended.py::TestProofFileAccess
- #2 Snapshot mesures fige : test_measurements_snapshot.py::TestSnapshotIsFrozen
- #3 Validation manuelle du paiement : payments/tests.py + test_proofs_extended.py

## Etat actuel

- 273 tests verts (2026-12-23)
- 73 % de couverture globale
