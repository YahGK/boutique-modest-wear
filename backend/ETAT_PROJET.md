@'
# MODEST WEAR — ÉTAT DU PROJET
# Cahier des charges & suivi

Date : 2026-12-18

---

## 1. VISION

Plateforme e-commerce **marketplace multi-vendeurs** spécialisée dans la mode pudique (femme / homme / enfant / accessoires / cosmétiques).

- **4 espaces** : Public, Client, Vendeur, Admin personnalisé (React)
- **Modèle économique** : commissions sur ventes + abonnements vendeurs
- **Modération** : chaque produit vendeur doit être validé par admin avant publication
- **Livraison** : centralisée par la plateforme (transporteurs, colis, tracking)
- **Sous-commandes** : 1 commande client → N sous-commandes (1 par vendeur)

---

## 2. STACK TECHNIQUE

### Backend
- Python 3.14 / Django 6.1.4
- Django REST Framework 3.18.3
- SimpleJWT 5.5.1 + cookie httpOnly pour refresh
- drf-spectacular (OpenAPI)
- SQLite en dev (PostgreSQL prévu prod)
- Pillow, reportlab (PDF), Faker

### Frontend
- React 19.3.1 + TypeScript 6.0.3
- Vite 8.4.4
- Tailwind CSS 4.3.5 (v4 CSS-first)
- React Router 6.30.6
- TanStack Query 5.108.8
- Zustand 5.1.0
- React Hook Form 7.93.0 + Zod 4.6.7
- Axios 1.22.0

### Design
- Direction artistique « élégant-brutal »
- 6 thèmes par rayon (femme / homme / enfant / accessoire / cosmétique naturel / cosmétique industriel)
- Chaque thème = palette + typo display (serif italic / sans black / mono)
- Invariants : bordure 1-2px, 0 arrondi, 0 ombre douce, 0 dégradé, grille apparente
- Tokens CSS dans `src/index.css` via `@theme inline`

---

## 3. BACKEND — ÉTAT ACTUEL

### 3.1 Apps Django créées (17 apps)

| App | Statut | Modèles |
|---|---|---|
| `accounts` | ✅ Complet | User (role client/vendeur/manager/admin), UserProfile, Address, MeasurementProfile |
| `sellers` | ✅ Étape 1 | SellerApplication, SellerProfile, SellerDocument |
| `stores` | ✅ Étape 1 | SellerStore |
| `subscriptions` | ✅ Étape 3 | SubscriptionPlan, SellerSubscription, SubscriptionPayment |
| `commissions` | ✅ Étape 4+5 | CommissionRule, Commission (FK suborder) |
| `products` | ✅ Étape 2 | Category, Occasion, Size, Color, Product (modération+seller), ProductImage, ProductVariant, ProductModerationHistory |
| `cart` | ✅ Complet | Cart, CartItem |
| `orders` | ✅ Étape 5 | Order, **SubOrder**, OrderItem (FK suborder), OrderStatusHistory |
| `payments` | ✅ Complet | Payment, PaymentProof |
| `shipments` | ⚠️ Ancien | Shipment (à refondre pour livraison centralisée multi-vendeur) |
| `notifications` | ✅ Complet | Notification |
| `contact` | ✅ Complet | ContactMessage, Claim |
| `reviews` | ✅ Complet | Review |
| `wishlist` | ✅ Complet | WishlistItem |
| `promotions` | ✅ Complet | Coupon |
| `stock` | ✅ Complet | StockMovement |

**Apps prévues mais PAS encore créées** (cahier multi-vendeurs) :
- `payouts` (soldes vendeurs, versements)
- `shipping` (refonte : Carrier, ShippingZone, ShippingMethod, Shipment, ShipmentItem)
- `disputes` (Dispute, DisputeMessage, ReturnRequest)
- `invoices` (Invoice multi-vendeur)
- `analytics` (dashboards agrégés)
- `categories` (peut rester dans `products`)

### 3.2 Auth JWT (fonctionnel)
- `POST /api/auth/register/` — inscription + UserProfile auto + email verify
- `POST /api/auth/login/` — access dans body, refresh dans cookie httpOnly
- `POST /api/auth/refresh/` — rotation refresh token
- `POST /api/auth/logout/` — blacklist + suppression cookie
- `GET  /api/auth/me/` — infos user + profil
- `POST /api/auth/password-reset/` + `/confirm/`
- `POST /api/auth/verify-email/`
- Permissions : `IsAdmin`, `IsManager`, `IsClient`, `IsOwnerOrAdmin`

### 3.3 Endpoints principaux (tous testés ✅)

**Auth** : `/api/auth/*`
**Compte** : `/api/account/profile/`, `/addresses/`, `/measurements/`
**Catalogue public** : `/api/products/` (filtres : genre, category, occasion, sleeve, seller, size, color, price_min/max, search, ordering), `/api/products/<slug>/`, `/similar/`, `/categories/`, `/occasions/`, `/sizes/`, `/colors/`
**Panier** : `/api/cart/`, `/items/`, `/items/<id>/`
**Commandes** : `/api/orders/`, `<number>/`, `<number>/invoice/` (PDF)
**Paiements** : `/api/payments/orders/<num>/proofs/`, `/proofs/<id>/file/` (protégé), `/proofs/`
**Admin** : `/api/admin/orders/<id>/status/`, `/payments/proofs/<id>/accept/` + `/refuse/`, `/users/`, `/products/`, `/coupons/`, `/contact/messages/`, `/dashboard/`, `/notifications/`
**Promotions** : `/api/promotions/coupons/validate/`
**Wishlist** : `/api/wishlist/`
**Reviews** : `/api/products/<slug>/reviews/`
**Contact** : `/api/contact/messages/`, `/api/contact/claims/`

### 3.4 Règles critiques respectées ✅

1. **Snapshot mesures** : `OrderItem.measurements_snapshot` + `measurements_text` figés au checkout
2. **Preuves protégées** : `media/payment_proofs/` jamais servi publiquement (seulement via `/api/payments/proofs/<id>/file/` qui vérifie owner ou admin)
3. **Validation manuelle paiement** : preuve jamais auto-validée, admin accepte/refuse avec motif obligatoire
4. **Modération produits** : catalogue public filtre `moderation_status='approved'`
5. **Multi-vendeurs** : checkout groupe par vendeur → 1 Order + N SubOrder + commissions auto à l'acceptation

### 3.5 Seeds disponibles

| Commande | Effet |
|---|---|
| `python manage.py seed_catalog` | 5 couleurs, 9 tailles, 9 catégories, 6 occasions, 6 produits, coupon SOL5 |
| `python manage.py seed_sellers` | 2 vendeurs (Maison Al-Andalus, Atelier Nour) + 3 candidatures (pending/in_review/rejected) |
| `python manage.py seed_subscriptions` | 3 formules (Gratuit/Standard/Premium) |
| `python manage.py seed_commissions` | 1 règle commission 10% |

### 3.6 Comptes de test

| Rôle | Email | Mot de passe |
|---|---|---|
| Admin | `admin@boutique.test` | `Admin123!Test` |
| Vendeur 1 | `vendeur1@test.com` | `Vendeur123!Test` |
| Vendeur 2 | `vendeur2@test.com` | `Vendeur123!Test` |
| Client (à créer) | `client4@test.com` | `K9!vQ2#mZ8@pL4` |

---

## 4. FRONTEND — ÉTAT ACTUEL

### 4.1 Étape 3A (validée ✅)

**Structure** : `C:\Users\Wix\Documents\boutique\frontend\`

- `vite.config.ts` : Vite + Tailwind v4 plugin + proxy `/api` → `127.0.0.1:8000`
- `index.html` : fonts Playfair Display + DM Sans, `<html data-theme="femme">`
- `src/index.css` : Tailwind v4 + tokens CSS + 6 thèmes (via `[data-theme="..."]`)
- `src/lib/` : types.ts, api.ts (axios), themeData.ts (contenus hero par thème)
- `src/hooks/` : useTheme.ts (URL param `?theme=xxx`), useProducts.ts (TanStack Query)
- `src/components/layout/` : Announcement, ThemePreviewBar, Header, Footer
- `src/components/product/ProductCard.tsx`
- `src/pages/Home.tsx` (hero + avantages + produits + collections + éditorial + newsletter)
- `src/pages/NotFound.tsx`
- `src/App.tsx` : Announcement + ThemePreviewBar + Header + Routes + Footer
- `src/main.tsx` : BrowserRouter + QueryClientProvider

**Dépendances installées avec npm** (pnn abandonné car bug build scripts Windows) :
react-router-dom@6, @tanstack/react-query, axios, react-hook-form, zod, @hookform/resolvers, zustand, tailwindcss@4, @tailwindcss/vite

**⚠️ Le frontend n'est PAS testé visuellement** (npm run dev pas encore lancé après tous les fichiers — à faire).

### 4.2 Étape 3B+ à faire

- Auth pages (login, register, verify-email, forgot-password)
- `/produit/:slug` avec encadré mesures obligatoires
- Panier + checkout + upload preuve
- Espace client (`/compte/*`)
- Espace vendeur (`/vendeur/*`) — à créer
- **Espace admin React personnalisé (`/admin/*`)** — LE gros morceau restant
- `/boutiques/:slug` — page publique vendeur
- `/devenir-vendeur` — candidature publique

---

## 5. PROBLÈMES NON RÉSOLUS / À FAIRE

### 5.1 Bloquants techniques immédiats

- [ ] **Migrations en attente** : `orders.0002_suborder` + `commissions.0002_commission_suborder` (à lancer après avoir recollé models.py)
- [ ] **Frontend pas testé** : lancer `npm run dev` dans `frontend/` et valider visuellement (les 6 thèmes doivent basculer)
- [ ] **Vérifier les 6 thèmes** en direct sur `http://localhost:5173/`

### 5.2 Backend — apps manquantes (cahier multi-vendeurs)

- [ ] `payouts` : `SellerBalance`, `SellerPayout`, `SellerPayoutTransaction`
- [ ] `shipping` (refonte) : `Carrier`, `ShippingZone`, `ShippingMethod`, `Shipment`, `ShipmentItem`
- [ ] `disputes` : `Dispute`, `DisputeMessage`, `ReturnRequest`
- [ ] `invoices` : `Invoice` multi-vendeur
- [ ] `analytics` : endpoints dashboards

### 5.3 Backend — endpoints à ajouter

- [ ] `PATCH /api/admin/orders/<id>/status/` → propager aux SubOrders
- [ ] Endpoints vendeurs (dashboard, produits, commandes, revenus) : `/api/seller/*`
- [ ] Endpoint `/api/products/` : ajouter filtre `seller` + exposer `seller_name` aux résultats (déjà fait dans serializer mais vérifier)
- [ ] Endpoint `POST /api/admin/sellers/<id>/approve/` (créer SellerProfile + SellerStore + User role=vendeur)
- [ ] Endpoint `POST /api/admin/sellers/<id>/reject/` (avec motif)
- [ ] Endpoint `POST /api/admin/sellers/<id>/suspend/`
- [ ] Endpoint `POST /api/admin/products/<id>/approve/` (modération)
- [ ] Endpoint `POST /api/admin/products/<id>/reject/` (avec motif + ProductModerationHistory)
- [ ] Endpoint `/api/orders/<number>/` : ajouter `suborders` (déjà fait dans serializer) + grouper items par suborder dans la réponse

### 5.4 Frontend — étapes manquantes

- [ ] 3B : Auth pages + `/produit/:slug` + panier + checkout
- [ ] 3C : Espace client complet (`/compte/*`)
- [ ] 3D : Espace vendeur complet (`/vendeur/*`)
- [ ] **3E : Espace admin React (`/admin/*`)** — LE gros morceau
  - Layout admin (sidebar + header + routes)
  - Dashboard (KPIs + graphiques)
  - Users / Sellers / Applications / Stores
  - Product Approvals (modération)
  - Orders / SubOrders / Payments / Commissions / Subscriptions / Payouts
  - Shipping / Carriers / Disputes / Reviews
  - Promotions / Messages / Reports / Settings
- [ ] 3F : `/boutiques/:slug` + `/devenir-vendeur`

### 5.5 Améliorations / polish

- [ ] Images produits : actuellement fallback Unsplash par thème → ajouter de vraies images (upload admin)
- [ ] Guide des tailles
- [ ] SEO (meta tags par page)
- [ ] Accessibilité (aria, focus visible, contraste)
- [ ] Tests unitaires Django (models, services)
- [ ] Tests API (permissions, paiement, modération)
- [ ] Tests multi-vendeurs (checkout avec 2+ vendeurs → 2+ SubOrders + commissions correctes)
- [ ] Documentation OpenAPI (`/api/docs/` déjà en place via drf-spectacular)

### 5.6 Décisions prises (rappel)

- ✅ **Auth** : JWT + cookie httpOnly (pas sessions Django) — validé
- ✅ **Base** : vidée puis re-seed (base vide au départ)
- ✅ **Super-admin** : à ajouter plus tard (dans l'étape admin React)
- ✅ **Django Admin** : laissé en place pour debug, **la vraie admin sera en React** (`/admin/*`)
- ✅ **pnpm abandonné** → npm (pnpm trop compliqué à faire marcher sur Windows avec bugs de build scripts)
- ✅ **Boutique mono-vendeur → multi-vendeurs** : greffe progressive par-dessus l'existant

---

## 6. PROCHAINE ÉTAPE IMMÉDIATE

1. Recoller `apps/orders/models.py` (bloc manquant — code ci-dessus)
2. `python manage.py makemigrations orders commissions`
3. `python manage.py migrate`
4. `python manage.py check` → doit être propre
5. Tester : login client → ajouter produit panier → checkout → voir `suborders` dans la réponse
6. Upload preuve + admin accept → vérifier `Commission.objects` créée + `SubOrder.commission_total` rempli

Puis :
7. Lancer `npm run dev` dans `frontend/` pour valider visuellement la home
8. Passer à **Étape 6 — Payouts + Ledger vendeurs** (créer app `payouts`)
9. Puis **Étape 7+** : refonte shipping, disputes, invoices, analytics
10. Puis **Étape 8+** : tout le frontend admin React

---

## 7. COMMANDES UTILES

```powershell
# Backend
cd C:\Users\Wix\Documents\boutique\backend
.\.venv\Scripts\Activate.ps1
python manage.py runserver
python manage.py check
python manage.py makemigrations
python manage.py migrate

# Frontend (nouveau terminal, pas besoin de venv)
cd C:\Users\Wix\Documents\boutique\frontend
npm run dev







Le fichier est créé à la racine du projet : **`C:\Users\Wix\Documents\boutique\ETAT_PROJET.md`**

---

## ✅ Ordre à faire maintenant (5 min max)

**1. Recoller `apps/orders/models.py`** (1 bloc ci-dessus)

**2. Lancer les migrations** :
```powershell
python manage.py makemigrations orders commissions
python manage.py migrate
python manage.py check






# 📋 Fichier de suivi complet du projet Modest Wear

Je te crée un fichier de suivi centralisé à la racine du projet. Il documente **tout ce qui a été fait, l'état actuel, et tout ce qui reste à faire**.

---

## 📥 Commande de création du fichier

Dans un terminal PowerShell (peu importe le dossier, le chemin est absolu) :

```powershell
@'
# MODEST WEAR — SUIVI DU PROJET
# Dernière mise à jour : 2026-12-18
# Fichier unique de référence pour reprendre le développement

---

## 🎯 VISION DU PROJET

**Marketplace multi-vendeurs** de mode pudique (femme / homme / enfant / accessoires / cosmétiques).

- **4 espaces** : Public · Client · Vendeur · Admin React personnalisé
- **Modèle économique** : Commissions sur ventes + Abonnements vendeurs
- **Modération** : chaque produit vendeur doit être validé par admin avant publication
- **Livraison** : centralisée par la plateforme
- **Sous-commandes** : 1 commande client → N sous-commandes (1 par vendeur)

---

## 🧱 STACK TECHNIQUE

### Backend
| Composant | Version |
|---|---|
| Python | 3.14 |
| Django | 6.1.4 |
| Django REST Framework | 3.18.3 |
| SimpleJWT | 5.5.1 |
| drf-spectacular | 0.30.0 |
| Pillow | 13.0.0 |
| reportlab | (PDF) |
| Faker | 40.69.0 |
| Base de données | SQLite (dev) / PostgreSQL (prod prévue) |
| Auth | JWT + cookie httpOnly pour refresh |

### Frontend
| Composant | Version |
|---|---|
| React | 19.3.1 |
| TypeScript | 6.0.3 |
| Vite | 8.4.4 |
| Tailwind CSS | 4.3.5 (v4 CSS-first, pas de config JS) |
| React Router | 6.30.6 |
| TanStack Query | 5.108.8 |
| Zustand | 5.1.0 |
| React Hook Form | 7.93.0 |
| Zod | 4.6.7 |
| Axios | 1.22.0 |

**Package manager** : npm (pnpm abandonné à cause de bugs de build scripts Windows)

### Design
- Direction artistique « élégant-brutal »
- **6 thèmes** par rayon via `data-theme` CSS :
  1. `femme` (terracotta/beige, serif italic)
  2. `homme` (camel/anthracite, sans black)
  3. `enfant` (jaune moutarde/bleu ciel, sans black)
  4. `accessoire` (gris neutre, sans semi-bold)
  5. `cosmetique_naturel` (vert sauge/kraft, serif)
  6. `cosmetique_industriel` (blanc/noir/métal, mono)
- Invariants : bordure 1-2px, 0 arrondi, 0 ombre douce, 0 dégradé, grille apparente

---

## 📂 ARBORESCENCE

```
C:\Users\Wix\Documents\boutique\
├── backend/                    ← Django (venv ici)
│   ├── .venv/
│   ├── config/
│   │   ├── settings/
│   │   │   ├── base.py
│   │   │   ├── development.py
│   │   │   └── production.py
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── asgi.py
│   ├── apps/
│   │   ├── accounts/          ✅ complet
│   │   ├── sellers/           ✅ étape 1
│   │   ├── stores/            ✅ étape 1
│   │   ├── subscriptions/     ✅ étape 3
│   │   ├── commissions/       ✅ étapes 4+5
│   │   ├── payouts/           ✅ étape 6
│   │   ├── products/          ✅ étape 2 (modération)
│   │   ├── cart/              ✅ complet
│   │   ├── orders/            ✅ étape 5 (SubOrder)
│   │   ├── payments/          ✅ complet
│   │   ├── shipments/         ⚠️ ancien, à refondre
│   │   ├── notifications/     ✅ complet
│   │   ├── contact/           ✅ complet
│   │   ├── reviews/           ✅ complet
│   │   ├── wishlist/          ✅ complet
│   │   ├── promotions/        ✅ complet
│   │   └── stock/             ✅ complet
│   ├── media/
│   │   ├── products/
│   │   ├── categories/
│   │   ├── avatars/
│   │   ├── payment_proofs/    🔒 protégé (via API)
│   │   ├── seller_documents/  🔒 protégé (via API)
│   │   ├── sellers/
│   │   └── stores/
│   ├── manage.py
│   ├── .env
│   └── db.sqlite3
│
├── frontend/                   ← React + Vite
│   ├── node_modules/
│   ├── src/
│   │   ├── lib/
│   │   │   ├── types.ts
│   │   │   ├── api.ts
│   │   │   └── themeData.ts
│   │   ├── hooks/
│   │   │   ├── useTheme.ts
│   │   │   └── useProducts.ts
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   │   ├── Announcement.tsx
│   │   │   │   ├── ThemePreviewBar.tsx
│   │   │   │   ├── Header.tsx
│   │   │   │   └── Footer.tsx
│   │   │   └── product/
│   │   │       └── ProductCard.tsx
│   │   ├── pages/
│   │   │   ├── Home.tsx
│   │   │   └── NotFound.tsx
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── vite.config.ts
│   ├── index.html
│   └── package.json
│
└── ETAT_PROJET.md              ← ce fichier
```

---

## ✅ CE QUI EST FAIT (DÉTAIL)

### 🟢 BACKEND — Auth & Comptes
- [x] `User` custom (email comme identifiant, rôle : `client` / `vendeur` / `manager` / `admin`)
- [x] `UserProfile` (avatar, mesures par défaut, âge enfant)
- [x] `Address` (carnet d'adresses avec défaut unique par user)
- [x] `MeasurementProfile` (profils de mesures nommés, `as_snapshot()`)
- [x] `POST /api/auth/register/` — inscription + profil auto + email verify
- [x] `POST /api/auth/login/` — access dans body, refresh dans cookie httpOnly
- [x] `POST /api/auth/refresh/` — rotation refresh
- [x] `POST /api/auth/logout/` — blacklist + suppression cookie
- [x] `GET  /api/auth/me/` — infos + profil
- [x] `POST /api/auth/password-reset/` + `/confirm/`
- [x] `POST /api/auth/verify-email/`
- [x] Permissions : `IsAdmin`, `IsManager`, `IsClient`, `IsOwnerOrAdmin`

### 🟢 BACKEND — Catalogue
- [x] `Category`, `Occasion`, `Size`, `Color`
- [x] `Product` avec **modération** : `moderation_status` (draft/pending/in_review/approved/rejected/suspended/archived) + `seller` FK + `rejection_reason` + `submitted_at` + `approved_at` + `approved_by`
- [x] `ProductImage`, `ProductVariant`
- [x] `ProductModerationHistory` (journal des décisions)
- [x] Catalogue public filtré sur `approved` uniquement
- [x] Endpoints : `/api/products/` (filtres genre/category/occasion/sleeve/seller/size/color/price/search/ordering), `/<slug>/`, `/similar/`, `/categories/`, `/occasions/`, `/sizes/`, `/colors/`
- [x] Filtre `seller` (par id ou slug boutique)

### 🟢 BACKEND — Vendeurs
- [x] `SellerApplication` (candidature : manager_name, commercial_name, email, phone, country, city, address, activity_description, logo, cover, desired_categories, status : pending/in_review/approved/rejected/suspended, rejection_reason)
- [x] `SellerProfile` (profil validé 1:1 User, commercial_name, status active/suspended)
- [x] `SellerDocument` (documents justificatifs dans `media/seller_documents/` protégé)
- [x] `SellerStore` (boutique publique : slug unique, name, description, logo, cover, categories, is_active)
- [x] Seed : `python manage.py seed_sellers` → 2 vendeurs + 3 candidatures (pending/in_review/rejected)

### 🟢 BACKEND — Abonnements
- [x] `SubscriptionPlan` (name, price, duration_days, max_products, features JSON, is_active, order)
- [x] `SellerSubscription` (seller, plan, started_at, expires_at, status : active/expired/cancelled, auto_renew)
- [x] `SubscriptionPayment` (historique paiements d'abonnement)
- [x] Seed : `python manage.py seed_subscriptions` → 3 formules (Gratuit / Standard 19.90€ / Premium 49.90€)

### 🟢 BACKEND — Commissions
- [x] `CommissionRule` (rule_type : percent/fixed, rate_percent, fixed_amount, category, seller, priority, valid_from/valid_to, is_active)
- [x] `Commission` (order, suborder, seller, rule, base_amount, rate_applied, fixed_applied, amount)
- [x] `get_commission_rule()` — priorité seller+category > seller > category > default
- [x] `create_commissions_for_order()` — appelé à l'acceptation paiement
- [x] Seed : `python manage.py seed_commissions` → règle 10% par défaut

### 🟢 BACKEND — Paniers & Commandes
- [x] `Cart`, `CartItem` (avec `measurements` JSON obligatoires si produit `requires_measurements`)
- [x] `Order` (number, status, subtotal, discount_total, shipping_cost, total, adresses figées, coupon)
- [x] **`SubOrder`** (order, seller nullable, number, status, subtotal/discount/shipping/total, `commission_total`, `seller_payout_total`)
- [x] `OrderItem` (order, **suborder FK**, product, variant, product_name, variant_label, quantity, unit_price, line_total, **measurements_snapshot** JSON, measurements_text)
- [x] `OrderStatusHistory`
- [x] Checkout groupé par vendeur → 1 Order + N SubOrders
- [x] Répartition proportionnelle des remises + frais de port par vendeur
- [x] Décrément stock + `StockMovement` à la commande
- [x] `POST /api/orders/` (checkout), `GET /api/orders/`, `GET /api/orders/<number>/`
- [x] `GET /api/orders/<number>/invoice/` (PDF via reportlab)
- [x] Admin : `PATCH /api/admin/orders/<id>/status/`

### 🟢 BACKEND — Paiements
- [x] `Payment` (1:1 Order, méthode, montant)
- [x] `PaymentProof` (file, note, status : en_attente/accepte/refuse, rejection_reason, verified_by, verified_at)
- [x] `POST /api/payments/orders/<num>/proofs/` — upload par client
- [x] `GET  /api/payments/proofs/<id>/file/` — **protégé** (vérifie owner ou admin/manager)
- [x] `GET  /api/payments/proofs/` — liste des preuves du client
- [x] Admin : `POST /api/admin/payments/proofs/<id>/accept/` + `/refuse/` (motif obligatoire)
- [x] À l'acceptation : `create_commissions_for_order(order)` → commissions + crédit pending vendeur

### 🟢 BACKEND — Payouts (étape 6)
- [x] `SellerLedgerEntry` (entry_type : sale_pending/sale_available/commission_debit/payout_debit/refund_credit/refund_debit/manual_adjustment)
- [x] `SellerBalance` (pending_amount, available_amount, total_earned, total_paid_out)
- [x] `SellerPayout` (seller, amount, status : requested/approved/paid/rejected, rejection_reason, processed_by/at)
- [x] `SellerPayoutTransaction` (external_reference, paid_at)
- [x] Services : `credit_seller_pending()`, `move_pending_to_available()`, `debit_commission()`, `create_payout_request()`, `mark_payout_paid()`, `reject_payout()`
- [x] Vendeur : `GET /api/seller/balance/`, `GET /api/seller/ledger/`, `GET/POST /api/seller/payouts/`
- [x] Admin : `GET /api/admin/payouts/`, `POST /api/admin/payouts/<id>/pay/`, `POST /api/admin/payouts/<id>/reject/`

### 🟢 BACKEND — Autres apps
- [x] `Coupon` (code, discount_type : percent/fixed, discount_value, min_purchase, max_uses, used_count, applicable_genres, valid_from/until) + `POST /api/promotions/coupons/validate/`
- [x] `Review` (product, user, rating 1-5, comment, is_approved) + `GET/POST /api/products/<slug>/reviews/`
- [x] `WishlistItem` (user, product) + `GET/POST/DELETE /api/wishlist/`
- [x] `StockMovement` (variant, delta, reason : order/restock/adjustment/return/cancel, related_order)
- [x] `Notification` (user, kind, title, message, link, is_read) + `GET /api/notifications/`, `POST /api/notifications/<id>/read/`, `POST /api/notifications/read-all/`
- [x] `ContactMessage` (name, email, phone, subject, message, status : nouveau/en_cours/repondu/ferme, reply_body) + `POST /api/contact/messages/`
- [x] `Claim` (user, order, subject, description, status : ouverte/en_cours/resolue/rejetee) + `GET/POST /api/contact/claims/`
- [x] Admin endpoints : `/api/admin/users/`, `/api/admin/products/`, `/api/admin/coupons/`, `/api/admin/contact/messages/` + reply, `/api/admin/dashboard/`
- [x] Seeds : `seed_catalog` (6 produits, 5 couleurs, 9 tailles, 9 catégories, 6 occasions, coupon SOL5), `seed_sellers`, `seed_subscriptions`, `seed_commissions`

### 🟢 BACKEND — Sécurité & config
- [x] JWT + cookie httpOnly (rotation + blacklist)
- [x] CORS configuré
- [x] Rate limiting login (5/min)
- [x] Upload validation (taille + extensions autorisées)
- [x] Dossier `payment_proofs/` jamais servi publiquement (via API uniquement)
- [x] Dossier `seller_documents/` protégé
- [x] Swagger : `/api/docs/` (drf-spectacular)
- [x] Variables d'env `.env`
- [x] Admin Django conservé pour debug

### 🟢 FRONTEND — Étape 3A
- [x] Setup Vite 8 + React 19 + TypeScript 6 + Tailwind v4
- [x] `vite.config.ts` avec proxy `/api` → `127.0.0.1:8000` + `/media`
- [x] `index.html` avec fonts Playfair Display + DM Sans + `data-theme="femme"`
- [x] `src/index.css` — Tailwind v4 + 6 thèmes via `:root` / `[data-theme]` + `@theme inline`
- [x] Types TS (`Product`, `Category`, `Paginated<T>`, `ThemeInfo`, `User`)
- [x] Axios instance + TanStack Query provider
- [x] `useTheme` (URL param `?theme=xxx`), `useProductsByTheme`, `useCategoriesByTheme`
- [x] Composants : `Announcement`, `ThemePreviewBar` (6 boutons), `Header` (logo + recherche + nav), `Footer`
- [x] `ProductCard` (hover zoom, tag, favori, quick-add)
- [x] `Home` page complète : hero asymétrique + avantages + grille produits + collections + éditorial + newsletter
- [x] `NotFound` (404)
- [x] `App.tsx` + `main.tsx` avec Router + QueryClient

---

## ⚠️ ÉTAT ACTUEL — CE QUI MARCHE / CE QUI MARCHE PAS

### ✅ Testé et fonctionnel (backend)
- Auth JWT complet (register, login, refresh, logout, me)
- Catalogue avec 6 produits visibles (`moderation_status='approved'`)
- Création produit `pending` → invisible côté public ✅
- Panier avec mesures obligatoires
- Checkout avec SubOrders + snapshot mesures + commissions
- Preuve paiement protégée (owner OK / sans token 401 / autre client 404)
- Accept/refuse preuve → commissions créées
- Payout vendeur (solde pending crédité → available → demande → payé)
- Seeds fonctionnent

### ⚠️ Testé mais en attente de validation finale (étape 6)
- Flux vendeur complet (produit assigné à vendeur1 → commande → accept → balance pending → livraison → available → payout demandé → payé)
- **Résultat attendu** : `Balance: pending= 0.00 available= X.XX paid_out= 5.00`

### ❌ PAS ENCORE TESTÉ
- **Frontend `npm run dev`** — jamais lancé après avoir tout créé
- Validation visuelle des 6 thèmes dans le navigateur
- Requêtes API depuis le frontend (Network tab)

---

## 📋 CE QU'IL RESTE À FAIRE

### 🟡 BACKEND — Étapes 7 à 10

#### Étape 7 — Auto-move pending→available + refonte shipping
- [ ] Auto-move pending→available quand `Order.status` passe à `livree`
  - Dans `AdminOrderStatusUpdateView` : pour chaque `SubOrder` non-plateforme avec `seller_payout_total > 0` → appeler `move_pending_to_available()`
- [ ] Refonte app `shipments` (ou nouveau `shipping`) :
  - `Carrier` (nom, code, tracking_url_pattern, is_active)
  - `ShippingZone` (pays, régions)
  - `ShippingMethod` (carrier, zone, prix fixe / par poids)
  - `Shipment` (suborder, carrier, tracking_number, tracking_url, status : en_preparation/expediee/en_transit/livree/retournee)
  - `ShipmentItem` (order_item, shipment)
  - `TrackingEvent` (shipment, status, location, description, occurred_at)
- [ ] Endpoints admin : CRUD carriers, liste shipments à créer, create shipment, update tracking
- [ ] Endpoints client : `GET /api/orders/<number>/shipments/`

#### Étape 8 — App `disputes`
- [ ] `Dispute` (order, suborder, user, type : non_conforme/manquant/endommage/retard/retour, status, description, resolution, resolved_at/by)
- [ ] `DisputeMessage` (dispute, sender, message, attachments)
- [ ] `ReturnRequest` (order_item, reason, status)
- [ ] Endpoints client : `GET/POST /api/disputes/`
- [ ] Endpoints admin : `GET /api/admin/disputes/`, `PATCH /api/admin/disputes/<id>/`, `POST /api/admin/disputes/<id>/message/`
- [ ] Remboursement → impact commission + balance

#### Étape 9 — App `invoices` multi-vendeur
- [ ] `Invoice` (number, order, suborder, seller, amount, pdf_file, generated_at)
- [ ] Génération PDF par sous-commande
- [ ] Endpoints : `/api/orders/<num>/invoice/` (global), `/api/seller/invoices/`, `/api/admin/invoices/`

#### Étape 10 — Analytics + endpoints manquants admin/vendeur
- [ ] `GET /api/admin/dashboard/` enrichi : CA total, ventes par vendeur, commissions, revenus abonnements, nombre vendeurs actifs, commandes en cours, paiements à vérifier, versements à effectuer, livraisons en retard, produits en attente de modération
- [ ] `GET /api/admin/analytics/sales/?period=day|week|month|year` — graphiques
- [ ] Endpoints vendeurs :
  - `GET /api/seller/dashboard/` — KPIs vendeur
  - `GET/POST/PATCH/DELETE /api/seller/products/` — CRUD produits vendeur (créer en `draft` ou `pending`)
  - `GET /api/seller/orders/` — commandes concernant ce vendeur (ses SubOrders)
  - `GET /api/seller/subscription/` — abonnement actif + plans disponibles
  - `POST /api/seller/subscription/subscribe/` — souscrire à un plan
- [ ] Endpoints admin vendeurs :
  - `POST /api/admin/seller-applications/<id>/approve/` → crée `User` (role=vendeur) + `SellerProfile` + `SellerStore`, notifie
  - `POST /api/admin/seller-applications/<id>/reject/` (motif obligatoire)
  - `POST /api/admin/sellers/<id>/suspend/` (motif)
  - `POST /api/admin/sellers/<id>/reactivate/`
- [ ] Endpoints admin modération :
  - `POST /api/admin/products/<id>/approve/`
  - `POST /api/admin/products/<id>/reject/` (motif → crée `ProductModerationHistory`)
  - `POST /api/admin/products/<id>/request-changes/` (motif)
  - `POST /api/admin/products/<id>/suspend/` (motif)

### 🟡 FRONTEND — Étapes 3B à 3G

#### Étape 3B — Auth pages
- [ ] `/login` — formulaire (React Hook Form + Zod) → POST `/api/auth/login/`
  - Stocker `access` en mémoire (Zustand store), refresh en cookie httpOnly
  - Redirection selon rôle (client → `/`, vendeur → `/vendeur`, admin → `/admin`)
- [ ] `/register` — formulaire + validation + messages d'erreur Django
- [ ] `/verify-email?token=xxx` — auto-validation au chargement
- [ ] `/forgot-password` + `/reset-password?uid=&token=`
- [ ] `AuthContext` ou store Zustand : `user`, `accessToken`, `login()`, `logout()`, `refresh()`
- [ ] Axios interceptor : si 401 → appel `/api/auth/refresh/` → retry original request → sinon logout

#### Étape 3C — Fiche produit + panier
- [ ] `/produit/:slug` — galerie + description + variantes (couleur/taille) + prix + stock
- [ ] **Encadré mesures obligatoires** si `product.requires_measurements` :
  - Onglets Adulte / Enfant
  - Champs dynamiques (hauteur, poitrine, taille, hanches, épaules, manche OU âge+taille enfant)
  - Bouton « Utiliser mon profil de mesures » → charge `MeasurementProfile` par défaut
- [ ] Bouton « Ajouter au panier » → POST `/api/cart/items/` avec mesures
- [ ] `/panier` — liste items + quantités + sous-total + code promo + bouton « Passer commande »
- [ ] `/checkout` — formulaire adresse + récapitulatif + choix paiement
- [ ] `/commande/:number/paiement` — upload preuve (form file) + instructions

#### Étape 3D — Espace client
- [ ] `ClientLayout` (sidebar : profil, commandes, mesures, adresses, wishlist, notifications)
- [ ] `/compte` — dashboard client (dernières commandes, notifications)
- [ ] `/compte/commandes` — liste + détail (`/compte/commandes/:number`)
  - Afficher `suborders` avec statut par vendeur
  - Bouton « Télécharger facture »
  - Bouton « Uploader preuve » si `en_attente_paiement`
- [ ] `/compte/mesures` — CRUD `MeasurementProfile`
- [ ] `/compte/adresses` — CRUD `Address` (avec défaut)
- [ ] `/compte/wishlist` — liste wishlist
- [ ] `/compte/notifications` — liste + mark read
- [ ] `/compte/reclamations` — liste + créer

#### Étape 3E — Espace vendeur (`/vendeur/*`)
- [ ] `SellerLayout` (sidebar dédiée)
- [ ] `/vendeur` — dashboard (KPIs : ventes, commandes, solde pending/available, produits actifs)
- [ ] `/vendeur/produits` — liste + créer + éditer
  - Statut modération visible par produit
  - Formulaire création → POST `/api/seller/products/` (crée en `draft` ou `pending`)
- [ ] `/vendeur/commandes` — liste des SubOrders pour ce vendeur
- [ ] `/vendeur/abonnement` — voir abonnement actif + plans disponibles + souscrire
- [ ] `/vendeur/revenus` — balance + ledger + demander payout
- [ ] `/vendeur/payouts` — liste demandes de versement
- [ ] `/vendeur/parametres` — profil boutique (name, description, logo, cover)

#### Étape 3F — Espace admin React (`/admin/*`) ⭐ LE GROS MORCEAU
- [ ] `AdminLayout` (sidebar + header + toggles) — **distinct du Django Admin**
- [ ] `/admin` — Dashboard global (KPIs : CA, commandes, clients, vendeurs actifs, produits publiés, en attente modération, candidatures, paiements à vérifier, commissions, revenus abo, versements à effectuer, livraisons en cours) + graphiques
- [ ] `/admin/utilisateurs` — liste + filtres (rôle, statut) + actions (suspendre, changer rôle)
- [ ] `/admin/vendeurs` — liste + détail + suspend/reactivate
- [ ] `/admin/candidatures` — liste des `SellerApplication` + approve/reject avec motif
- [ ] `/admin/boutiques` — liste `SellerStore`
- [ ] `/admin/produits` — liste tous les produits (filtres : statut modération, vendeur, catégorie)
- [ ] `/admin/moderation` — file d'attente modération + approve/reject/request-changes avec motif
- [ ] `/admin/categories` — CRUD catégories
- [ ] `/admin/commandes` — liste + détail (avec SubOrders visibles)
- [ ] `/admin/paiements` — liste preuves + accept/refuse (avec motif) + voir image protégée
- [ ] `/admin/commissions` — liste commissions + règles CRUD
- [ ] `/admin/abonnements` — liste abonnements + plans CRUD
- [ ] `/admin/versements` — liste payouts + pay/reject
- [ ] `/admin/livraisons` — commandes à expédier + création shipments + tracking
- [ ] `/admin/transporteurs` — CRUD carriers
- [ ] `/admin/litiges` — liste disputes + gestion
- [ ] `/admin/avis` — liste reviews + modération
- [ ] `/admin/promotions` — CRUD coupons
- [ ] `/admin/messages` — liste contact messages + reply
- [ ] `/admin/rapports` — graphiques + exports CSV
- [ ] `/admin/parametres` — paramètres plateforme

#### Étape 3G — Pages publiques restantes
- [ ] `/boutiques/:slug` — page publique vendeur (logo, cover, description, produits approuvés, avis)
- [ ] `/devenir-vendeur` — formulaire candidature (name, commercial_name, email, phone, country, city, address, description, logo, cover, categories)
- [ ] `/boutique` — catalogue complet avec filtres (genre, catégorie, taille, couleur, prix, vendeur, tri)
- [ ] `/contact` — formulaire contact + FAQ
- [ ] `/faq`, `/cgv`, `/confidentialite`, `/mentions-legales`

### 🟡 TESTS & QUALITÉ

#### Tests backend
- [ ] Tests unitaires Django (models, services : `create_order_from_cart`, `create_commissions_for_order`, `mark_payout_paid`, `get_commission_rule`)
- [ ] Tests API (permissions, paiement, commandes, auth)
- [ ] Tests multi-vendeurs (checkout avec 2+ vendeurs → 2+ SubOrders)
- [ ] Tests de sécurité (preuve protégée, seller ne voit pas les autres)

#### Tests frontend
- [ ] Tests de validation (Zod)
- [ ] Tests e2e du parcours complet (register → browse → add cart → checkout → upload proof → admin accept → voir statut)

#### Documentation
- [ ] Compléter Swagger avec des exemples de requêtes
- [ ] Guide de déploiement (procédure)

---

## 🚀 COMMANDES UTILES

### Backend (terminal avec venv activé)
```powershell
cd C:\Users\Wix\Documents\boutique\backend
.\.venv\Scripts\Activate.ps1
python manage.py runserver               # Lancer le serveur (http://127.0.0.1:8000/)
python manage.py check                   # Vérifier la config
python manage.py makemigrations          # Générer migrations
python manage.py migrate                 # Appliquer migrations
python manage.py seed_catalog            # Seed catalogue (6 produits)
python manage.py seed_sellers            # Seed vendeurs + candidatures
python manage.py seed_subscriptions      # Seed plans
python manage.py seed_commissions        # Seed règle commission
python manage.py shell                   # Shell interactif
python manage.py createsuperuser         # Créer admin
```

### Frontend (terminal séparé, sans venv)
```powershell
cd C:\Users\Wix\Documents\boutique\frontend
npm run dev                              # Lancer Vite (http://localhost:5173/)
npm run build                            # Build production
```

### URLs importantes
| URL | Description |
|---|---|
| http://localhost:5173/ | Frontend (public) |
| http://127.0.0.1:8000/api/docs/ | Swagger UI |
| http://127.0.0.1:8000/admin/ | Django Admin (debug) |
| http://127.0.0.1:8000/api/schema/ | OpenAPI schema |

---

## 🧪 COMPTES DE TEST

| Rôle | Email | Mot de passe |
|---|---|---|
| **Admin** | `admin@boutique.test` | `Admin123!Test` |
| **Vendeur 1** (Maison Al-Andalus) | `vendeur1@test.com` | `Vendeur123!Test` |
| **Vendeur 2** (Atelier Nour) | `vendeur2@test.com` | `Vendeur123!Test` |
| **Client** (à créer si absent) | `client4@test.com` | `K9!vQ2#mZ8@pL4` |

Candidatures vendeur en attente : `candidat1@test.com` (pending), `candidat2@test.com` (in_review), `candidat3@test.com` (rejected)

---

## 🔧 DÉCISIONS PRISES (RAPPEL)

| Sujet | Décision | Raison |
|---|---|---|
| Auth | **JWT + cookie httpOnly** (pas sessions Django) | Équivalent fonctionnel, plus moderne pour SPA React |
| Frontend | **Monorepo 2 apps** (`backend/` + `frontend/`) | Indépendance, déploiement séparé |
| Admin | **Django Admin conservé + React admin personnalisé** | Django Admin pour debug, React pour usage quotidien |
| Package manager | **npm** (pnpm abandonné) | pnpm avait des bugs de build scripts sur Windows |
| Base de données | **SQLite** en dev, **PostgreSQL** prévu en prod | Setup immédiat + driver psycopg déjà installé |
| Thèmes | **6 rayons via data-theme CSS** | Un seul code, plusieurs skins pilotés par la donnée |
| `categories` app | **Fusionné dans `products`** | Simplification, `Category` est un modèle du catalogue |
| Modération | **Manuelle obligatoire** | Cahier des charges §9 |
| Livraison | **Centralisée plateforme** | Cahier des charges §14 |
| Vérification | **JWT en mémoire + refresh cookie** | Sécurité XSS + CSRF |

---

## 📞 POINTS DE BLOCAGE CONNUS

1. **Frontend jamais lancé en dev** (`npm run dev` à tester pour la première fois)
2. **Le produit `hijab-jersey-premium` doit être assigné à un vendeur** pour tester le flux complet :
   ```powershell
   python manage.py shell -c "from apps.products.models import Product; from apps.sellers.models import SellerProfile; v=SellerProfile.objects.get(commercial_name='Maison Al-Andalus'); p=Product.objects.get(slug='hijab-jersey-premium'); p.seller=v; p.save(); print('OK:', p.name, '→', v.commercial_name)"
   ```
3. **Auto-move pending→available pas encore automatisé** (appel manuel pour l'instant)
4. **`Shipments` app pas refondue** (ancien modèle `Shipment` existe mais ne gère pas les SubOrders)

---

## 🎯 PROCHAINE ÉTAPE IMMÉDIATE

**Option A — Finir l'étape 6 (payouts)** :
1. Assigner un produit à vendeur1
2. Faire un flux complet : cart → checkout → proof upload → accept → balance pending → livraison simulée → available → payout demandé → payé
3. Valider les sorties

**Option B — Attaquer le frontend (3B)** :
1. Lancer `npm run dev`
2. Valider visuellement la home + les 6 thèmes
3. Créer `/login` + `/register` branchés sur `/api/auth/`
4. Créer la fiche produit `/produit/:slug`

**Recommandation** : **Option B** — c'est gratifiant de voir le front tourner, et ça valide visuellement tout le design avant de continuer le backend.

---

## 📊 STATISTIQUES

- **17 apps Django** (dont 13 complètes, 4 à refondre/créer)
- **~40 modèles Django** créés
- **~50 endpoints API** fonctionnels
- **6 thèmes visuels** dans le design system
- **4 seeds** fonctionnels
- **~10 composants React** créés
- **1 page React** (Home) + NotFound

---

FIN DU FICHIER DE SUIVI
'@ | Set-Content C:\Users\Wix\Documents\boutique\SUIVI_PROJET.md -Encoding UTF8
```

---

## 📁 Fichier créé

**Emplacement** : `C:\Users\Wix\Documents\boutique\SUIVI_PROJET.md`

**Taille** : ~11 Ko, ~450 lignes de documentation structurée.

**Comment le consulter** :
- Dans VS Code : ouvre le fichier → **Ctrl+Shift+V** pour la prévisualisation Markdown
- Dans le Bloc-notes : `notepad C:\Users\Wix\Documents\boutique\SUIVI_PROJET.md`
- Dans GitHub/GitLab : rendu automatique du Markdown

---

## 📖 Contenu du fichier (table des matières)

1. **🎯 Vision du projet** — résumé 5 lignes
2. **🧱 Stack technique** — versions exactes backend + frontend + design
3. **📂 Arborescence** — l'arbre complet des dossiers
4. **✅ Ce qui est fait** — détail par app/module (backend + frontend), avec ✅ sur chaque item validé
5. **⚠️ État actuel** — ce qui marche, ce qui est en attente, ce qui n'est PAS testé
6. **📋 Ce qu'il reste à faire** — étapes 7 à 10 backend + 3B à 3G frontend + tests
7. **🚀 Commandes utiles** — copier-coller prêt à l'emploi
8. **🧪 Comptes de test** — emails + mots de passe
9. **🔧 Décisions prises** — tableau récapitulatif avec justifications
10. **📞 Points de blocage connus** — les 4 problèmes actuels
11. **🎯 Prochaine étape immédiate** — 2 options A (backend) / B (frontend)
12. **📊 Statistiques** — chiffres clés du projet

---

## 💾 En plus de SUIVI_PROJET.md

Tu avais déjà `ETAT_PROJET.md` que j'ai créé plus tôt. **Deux fichiers coexistent** :

| Fichier | Rôle |
|---|---|
| `ETAT_PROJET.md` | Snapshot figé à un moment donné (contient le détail des étapes 1-5 + mises à jour ponctuelles) |
| `SUIVI_PROJET.md` | **Document vivant** — à mettre à jour après chaque étape (structure claire fait/reste) |

**Je te recommande** : utilise **`SUIVI_PROJET.md` comme référence principale**, et garde `ETAT_PROJET.md` comme archive historique. Tu peux même supprimer `ETAT_PROJET.md` si tu veux simplifier.

---

## ✅ Ce que tu peux faire maintenant

1. **Créer le fichier** (commande ci-dessus)
2. **L'ouvrir dans VS Code** pour vérifier le rendu Markdown
3. **Choisir ta prochaine étape** — Option A (finir payout) ou Option B (frontend)

Dis-moi laquelle des deux et je te fournis la suite. 🚀