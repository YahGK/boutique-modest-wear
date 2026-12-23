# PLAN — État actuel du projet Modest Wear

*Dernière mise à jour : 23 décembre 2026*

## ✅ Fait (validé et testé)

### Backend
- 18 apps Django complètes
- **Auto-move payout validé** : `status → livree` déclenche `move_pending_to_available()` (L105 de `orders/views_admin.py`)
- Endpoints publics boutiques : `/api/boutiques/` et `/api/boutiques/<slug>/`
- Endpoint public candidature vendeur : `POST /api/seller-applications/`
- **15 tests automatisés verts** (payments, payouts, accounts)

### Frontend
- 19 pages admin (toutes avec CRUD métier)
- Pages publiques : `/`, `/boutique`, `/boutiques/:slug`, `/produit/:slug`, `/panier`, `/checkout`, `/favoris`, `/contact`, `/devenir-vendeur`
- Espaces client `/compte/*` (9 pages) + vendeur `/vendeur/*` (10 pages)
- **Thème luxe** blanc / noir / or (`--paper: #ffffff`, `--accent: #c9a961`)
- **Sidebar admin** vert forêt `#1A3D2E` + or brossé `#C9A96E`
- **Header auth-aware** (Connexion / Inscription / Compte / Favoris / Panier / Déconnexion)
- **Upload images produits** (drag & drop) dans AdminProducts

### Business model validé
- Commande livrée → solde vendeur auto-move (`pending → available`)
- Commission 10% prélevée au paiement
- Ledger tracé (`sale_pending`, `sale_available`)
- Candidature vendeur → admin approuve → vendeur créé

## ⏳ À faire (priorités basses)

| Sujet | Effort |
|---|---|
| Super-admin distinct | 1 h |
| Page `/forgot-password` | 15 min |
| SMTP prod | bloqué (infra) |
| S3/Cloudinary médias | bloqué (infra) |
| Paiement en ligne (Waafi/D-Money) | bloqué (API marchand) |

## 🔐 Comptes de test

| Rôle | Email | Password |
|---|---|---|
| Admin | admin@boutique.test | Admin123!Test |
| Vendeur | vendeur1@test.com | Vendeur123!Test |
| Client | client-test@test.com | Test123!Test |
---

## ✅ Complété le 23 décembre 2026

- **`/forgot-password` + `/reset-password`** : parcours complet frontend branché sur `/api/auth/password-reset/` + `/confirm/`
- **Super-admin distinct** :
  - `User.Role.SUPER_ADMIN = "super_admin"` ajouté
  - `is_admin` inclut super_admin (rétrocompatibilité `IsAdmin`)
  - `is_super_admin` property + permission `IsSuperAdmin` créées
  - `admin@boutique.test` promu en super_admin
  - Migration `accounts.0004_alter_user_role` appliquée

**Projet fonctionnellement complet côté code.** Items restants = infra (SMTP prod, S3/Cloudinary, paiement en ligne).

## 🧪 Tests (2026-12-23)

- **273 tests verts** — `pytest -q` en ~1m40
- **73 % de couverture** globale (`pytest --cov=apps --cov-report=html`)
- **Groupes** :
  - Auth + Permissions + Modèles (`apps/accounts`)
  - Checkout + Snapshot mesures figé (`apps/orders`)
  - Preuves + Commissions par vendeur (`apps/payments`)
  - Modération + Variants (`apps/products`)
  - Ledger + Payouts (`apps/payouts`)
  - Contact + Claims (`apps/contact`)
  - Reviews (`apps/reviews`)
- **Règles critiques couvertes** (cahier §21) :
  - #1 Preuves de paiement protégées (owner/admin/autre/anon)
  - #2 Snapshot mesures figé (modif profil n'affecte pas la commande)
  - #3 Validation manuelle du paiement
- **Commission par vendeur** : `CommissionRule` avec `seller=X` → taux appliqué
- **Documentation** : `backend/tests/README.md`
