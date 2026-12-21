# AUDIT — Modest Wear (Django/DRF + React/TS)

Audit réalisé par exécution réelle du code (venv Linux dédié, `npm install` +
`npm run build`, scripts de reproduction sur base de données isolée en mémoire).
**`.env` et `db.sqlite3` n'ont pas été modifiés** : tous les tests ont tourné sur
une base de test créée par le test-runner Django (en mémoire) ou sur un fichier
séparé. Chaque affirmation ci-dessous est accompagnée de sa preuve.

---

## 0. Fiabilité des documents internes existants

Le projet contient déjà `backend/ETAT_PROJET.md` (42,9 Ko, dernière mention
2026-12-18) et `backend/audit-backend.txt` (20 Ko). Vérification faite :

- **`audit-backend.txt` n'est pas un audit** : c'est un simple inventaire
  `chemin + taille de fichier` (`\apps\payments\views_admin.py   3.2 KB`), sans
  aucune analyse. Il ne peut pas servir de preuve ; je ne l'ai utilisé que pour
  confirmer la liste des fichiers existants.
- **`ETAT_PROJET.md` contient des affirmations fausses, dans les deux sens** :
  - Il affirme (ligne ~507-508, ~566) que *« Accept/refuse preuve → commissions
    créées »* est **✅ testé et fonctionnel**. C'est faux : voir §3.1, le flux
    plante systématiquement (`ModuleNotFoundError`) et 0 commission n'est créée.
  - Il liste comme *« reste à faire »* (Étape 7, Étape 10) : l'auto-déblocage
    pending→available à la livraison, et les endpoints d'approbation
    vendeurs/modération produits. **Ces deux éléments existent déjà et sont
    routés** (voir §1 et §3.3). Le document est donc aussi *en retard* sur le
    code par endroits.
  - Il parle encore de 17 apps ; le code en a 21 (voir §1).

**Conclusion : aucun des deux documents n'est fiable comme état des lieux.**
Toute reprise de travail doit se baser sur le code, pas sur ces fichiers (à
mettre à jour ou supprimer, voir PLAN.md).

Le cahier des charges fourni en parallèle de cette session (daté du
20/12/2026) a les mêmes écarts : il liste `disputes` et `invoices` comme
*« apps prévues, non encore créées »* — elles existent déjà et sont
fonctionnelles pour `disputes` (voir §3.4) — et il décrit 19 pages admin sur 20
en placeholder, alors qu'en réalité 18 des 20 sont de vraies pages (voir §2).

---

## 1. Les 21 apps Django — rôle et état réel

| App | Rôle | État réel (preuves) |
|---|---|---|
| `accounts` | Users, profils, mesures, adresses | ✅ Fonctionnel. Modèle `is_vendeur` défini **deux fois** (doublon inoffensif, voir §3.5) |
| `sellers` | Candidatures vendeurs, profils, suspension | ✅ Fonctionnel. Endpoints approve/reject/suspend/reactivate **existent et sont routés** (contrairement à ETAT_PROJET.md) |
| `stores` | Boutique publique par vendeur (slug, logo) | ✅ CRUD basique présent. Pas de page publique `/boutiques/:slug` côté front (voir §2) |
| `subscriptions` | Plans Gratuit/Standard/Premium | ✅ Modèles + vues admin+vendeur présents |
| `commissions` | Règles de commission (%, fixe, par vendeur/catégorie) | ✅ Logique de calcul présente et cohérente (`get_commission_rule`) — **mais jamais invoquée** (voir §3.1) |
| `payouts` | Solde vendeur, ledger, demandes de versement | ✅ Services bien écrits (atomiques, idempotents) et routés. Permissions perfectibles (voir §3.2) |
| `analytics` | Finances plateforme (CA, dépenses, résumé) | ✅ Présent, `IsManager` |
| `products` | Catalogue, variantes, modération | ✅ Fonctionnel. Catalogue public filtre bien `is_active=True, moderation_status=APPROVED` (vérifié dans le code) |
| `cart` | Panier + mesures | ✅ Présent |
| `orders` | Commande, **SubOrder**, items, historique statuts | ✅ Logique de transition de statut correcte ; déclenche l'auto-move payout (voir §3.1) |
| `payments` | Paiement par preuve manuelle | 🔴 **Cassé** : `services.py` n'existe pas (voir §3.1) |
| `shipments` | **Legacy** — ancien modèle Shipment | ⚠️ Mort-vivant : modèle de 29 lignes, vue de 3 lignes, **aucun `urls.py`**, non importé ailleurs. Candidat à suppression |
| `shipping` | Nouveau module expédition (Carrier, Zone, Tracking) | ✅ Fonctionnel et bien écrit, mais **déconnecté du statut `Order`** (voir §3.3) |
| `notifications` | Notifications in-app | ✅ Présent, utilisé partout (`notify()`) |
| `contact` | Formulaire contact + réclamations | ✅ Présent |
| `reviews` | Avis produits + modération | ✅ Présent |
| `wishlist` | Favoris | ✅ Présent |
| `promotions` | Coupons | ✅ Présent |
| `stock` | `StockMovement` (traçabilité) | ⚠️ Pas de `urls.py` : les mouvements sont créés (ex. `_restock_order`) mais **jamais consultables via API/front** (boîte noire en écriture seule) |
| `disputes` | Litiges, retours, remboursements | ✅ Fonctionnel et bien branché (`process_refund` appelé depuis la vue admin) — le document externe le dit pourtant "non créé" |
| `invoices` | Factures par sous-commande | ✅ Présent, routé (`/api/.../invoice/`, `/api/seller/invoices/`) — non audité en profondeur (hors scope temps) |

**Doublon confirmé : `shipments` vs `shipping`.** `shipments` est un reliquat
sans route ; `shipping` est le vrai module. Rien n'importe `apps.shipments` en
dehors de lui-même → suppression sans risque apparent (à confirmer par un grep
avant suppression, voir PLAN.md).

---

## 2. Frontend — pages et état réel

Comptage réel des lignes de code par page (pas une estimation) :

### Admin (`/admin/*`) — 20 routes
18 pages sont de vraies implémentations (91 à 599 lignes : Dashboard, Users,
Sellers, Applications, Stores, Products, Moderation, Orders, Payments,
Commissions, Subscriptions, Payouts, Shipments, Carriers, Disputes, Reviews,
Promotions, Messages). **2 ne le sont pas** :
- `parametres` (`Settings.tsx`, 16 lignes) : écran stylé mais vide (« Section
  à venir »), renvoie vers le Django Admin en attendant.
- `factures` : utilise littéralement `<AdminPlaceholder />`.

→ Le cahier des charges fourni en amont de cette session affirme *« 19 pages
sur 20 encore en placeholder »* : **c'est faux**, vérifié ligne à ligne.

### Vendeur (`/vendeur/*`) — 10 routes
Toutes réelles (130 à 592 lignes), y compris `ProductFormModal.tsx` (592
lignes). Aucun placeholder sauf le catch-all `*` (normal, page 404 interne).

### Client (`/compte/*`) — 9 routes
Toutes réelles (65 à 227 lignes : Dashboard, Orders, OrderDetail, Profile,
Addresses, Measurements, Notifications, Disputes, Invoices). Le cahier des
charges affirme cet espace *« non créé »* — **faux**, il existe et est
substantiel.

### Public — confirmé manquant (conforme au cahier des charges)
Absents de `App.tsx` : `/boutique` (catalogue filtré complet), `/boutiques/:slug`
(page publique vendeur), `/devenir-vendeur`, `/contact`, `/recherche`,
`/faq`, `/cgv`. Présents et réels : Home, ProductDetail, Cart, Favorites,
Checkout, OrderPayment, Login/Register/VerifyEmail/Logout.

**Constat global** : la documentation interne du projet sous-estime fortement
l'avancement du frontend admin/client, et surestime fortement la fiabilité du
backend paiements. Les deux erreurs vont dans des sens opposés — ne pas se
fier à une seule affirmation du document sans la vérifier dans le code.

---

## 3. Risques identifiés (preuves à l'appui)

### 3.1 🔴 CRITIQUE — Le flux de validation de paiement est cassé

Reproduit par exécution réelle (script Django isolé, DB en mémoire,
`db.sqlite3` jamais touché) :

```
POST /api/admin/payments/proofs/<id>/accept/
→ 500 Internal Server Error
→ ModuleNotFoundError: No module named 'apps.payments.services'
```

`apps/payments/views_admin.py` fait `from .services import
accept_payment_proof` à l'intérieur de la méthode `post()` — **ce fichier
`services.py` n'existe pas** dans `apps/payments/` (vérifié par `find`,
contrairement à `commissions`, `payouts`, `disputes`, `orders`, `shipping`,
`sellers`, `analytics`, `invoices` qui en ont tous un).

Conséquences vérifiées après l'appel :
- La preuve reste à l'état `en_attente` (jamais acceptée).
- `Commission.objects.count()` reste à **0** après l'appel : la fonction
  `create_commissions_for_order()` (bien écrite, dans `apps/commissions/services.py`)
  **n'est appelée nulle part dans tout le code** (`grep` sur tout le repo).
- Donc : aucune commission n'est jamais créée, aucun solde vendeur n'est jamais
  crédité en `pending`, et une commande ne peut jamais dépasser le statut
  `preuve_envoyee` par ce chemin.

Second bug, également reproduit (500, `FieldError`) sur
`GET /api/admin/payments/proofs/` :
```
django.core.exceptions.FieldError: Invalid field name(s) given in
select_related: 'order'. Choices are: payment, verified_by
```
`PaymentProof` n'a pas de champ `order` direct (seulement `payment`, qui a
lui-même un `order`). Le code fait `proof.order.user` /
`qs.select_related("order", ...)` au lieu de `proof.payment.order.user` /
`qs.select_related("payment__order", ...)`. Le bon chemin (`proof.payment.order`)
est d'ailleurs utilisé correctement ailleurs dans `apps/payments/views.py:82` —
l'incohérence est seulement dans `views_admin.py`.

**Impact business : la plateforme ne peut aujourd'hui ni valider un paiement
ni percevoir de commission via l'API/l'admin React.** C'est la fonctionnalité
la plus citée comme "fonctionnelle" dans la documentation interne, et c'est
celle qui est le plus cassée.

### 3.2 🟡 Permissions — incohérence mineure sur le module payouts

`apps/sellers/permissions.py` définit `IsVendeur` (vérifie rôle **+**
`SellerProfile` **+** `status == 'active'`). Mais `apps/payouts/views.py`
(`MyBalanceView`, `MyLedgerView`, `MyPayoutsView`) n'utilise que
`IsAuthenticated` + un simple `hasattr(request.user, "seller_profile")`.

- Chaque vue filtre bien le queryset par `request.user.seller_profile` → **pas
  de fuite de données entre vendeurs** (vérifié en lisant le code).
- Mais un vendeur **suspendu** (`status != 'active'`) peut quand même consulter
  son solde et faire une demande de versement, puisque le statut actif n'est
  jamais vérifié ici. À corriger par cohérence avec le reste de l'app `sellers`.

### 3.3 🟡 Paiements/commissions/reversements — logique métier à clarifier

- **`move_pending_to_available` fonctionne et est bien branché** (dans
  `AdminOrderStatusUpdateView`, déclenché quand un admin passe `Order.status`
  à `livree`) — contrairement à ce que dit `ETAT_PROJET.md`.
- **Mais il ne se déclenche que sur `Order.status`**, jamais sur
  `SubOrder.status` (qui existe, a 6 valeurs possibles, mais **n'est modifié
  nulle part dans tout le code** — vérifié par grep). Dans une marketplace
  multi-vendeurs, une commande peut regrouper plusieurs vendeurs qui livrent à
  des rythmes différents ; aujourd'hui, le déblocage des fonds est tout-ou-rien
  au niveau de la commande globale.
- **Le module `shipping` (tracking réel, `add_tracking_event()`) ne touche
  jamais `Order.status` ni `SubOrder.status`** — il met à jour uniquement
  `Shipment.status`. Si le futur workflow opérationnel passe par le suivi
  transporteur plutôt que par le changement manuel de statut de commande, le
  virement pending→available ne se déclenchera jamais.
- `seller_payout_total = suborder.total - commission` : `suborder.total`
  inclut potentiellement les frais de port collectés au client (`shipping_cost`
  fait partie du total). À confirmer si c'est voulu (le vendeur touche-t-il
  les frais de port, ou la plateforme doit-elle les retenir pour payer le
  transporteur ?) — rien dans le code ne tranche cette question.
- `apps/disputes/views_admin.py` convertit `refund_amount` en `float()` avant
  de le stocker, avant que `process_refund` le reconvertisse en `Decimal`. Sur
  des montants financiers, passer par `float` peut introduire des erreurs
  d'arrondi binaire. À remplacer par un parsing direct en `Decimal`.
- `SellerBalance.available_amount` peut devenir négatif après un remboursement
  (commentaire assumé dans le code : *"peut passer negatif"*) sans mécanisme
  de recouvrement sur les prochains versements. Voulu, mais à documenter
  explicitement côté produit.

### 3.4 🟢 Ce qui fonctionne bien (pour équilibrer le constat)

- `apps/disputes/services.py` (`process_refund`) : idempotent, gère le prorata
  multi-vendeurs, bien branché depuis la vue admin — **fonctionnel**.
- `apps/sellers/permissions.py` (`IsVendeur`) : bien conçu.
- Filtrage du catalogue public par `moderation_status=APPROVED` : correct.
- Endpoints d'approbation vendeurs et de modération produits : existent et
  sont routés, contrairement à ce qu'affirme la documentation interne.
- Protection des fichiers sensibles (`payment_proofs/`, `seller_documents/`) :
  confirmée dans `urls.py` — ces dossiers ne sont jamais servis par le pattern
  `re_path` de fichiers statiques (uniquement actif en `DEBUG=True` de toute
  façon, voir §3.6).

### 3.5 🟢 Qualité de code — points mineurs

- `User.is_vendeur` défini deux fois dans `accounts/models.py` (dernière
  définition gagne, aucun bug fonctionnel, juste du code mort).
- `config/urls.py` contient des lignes concaténées illisibles (probable reste
  de merge/copier-coller), sans impact fonctionnel mais à nettoyer.
- `pnpm-workspace.yaml` traîne encore dans `frontend/` alors que le projet est
  passé à `npm` (fichier orphelin, sans effet si npm est utilisé).

### 3.6 🟡 Paiement et e-mails : simulés, pas réels (confirmé)

- **E-mails** : `EMAIL_BACKEND` vaut `django.core.mail.backends.console.EmailBackend`
  par défaut dans `base.py`, et `development.py` le fixe explicitement à la
  même valeur. Le `.env` fourni ne le surcharge pas. **Aucun email n'est
  réellement envoyé** ; tout part dans la console du serveur.
- **Paiement** : aucune intégration de passerelle de paiement en ligne
  (Waafi, D-Money ou autre) n'existe dans le code — recherche exhaustive sans
  résultat. Le système repose entièrement sur l'upload d'une preuve
  (capture/photo/PDF) validée manuellement par un admin. C'est conforme au
  cahier des charges (paiement volontairement manuel), mais ce n'est **pas un
  paiement en ligne réel**, et ce flux est actuellement cassé (§3.1).
- **Config de production inexistante** : `config/settings/production.py` fait
  **0 octet**. Il n'y a aujourd'hui aucune configuration Postgres/prod
  réellement écrite, malgré ce que documents et cahier des charges laissent
  entendre.
- **`requirements.txt` ne contient pas `dj-database-url`**, alors que
  `settings/base.py` l'importe dès que `DATABASE_URL` est défini. Un
  déploiement avec Postgres via `DATABASE_URL` plantera au démarrage
  (`ModuleNotFoundError`) tant que ce paquet n'est pas ajouté.

---

## 4. Résultats des tests et du build (exécutés, pas supposés)

### Backend

| Commande | Résultat |
|---|---|
| `pip install -r requirements.txt` (venv Linux neuf) | ✅ OK, aucune erreur |
| `python manage.py check` | ✅ `System check identified no issues` |
| `python manage.py test apps` | ⚠️ **`Found 0 test(s)`** — les 21 apps n'ont que le squelette par défaut de `tests.py` (3 lignes, aucun cas de test réel) |
| `test_shipping.py` / `test_dispute_refund.py` (racine) | Ne sont **pas** des tests automatisés : scripts manuels avec `print()`, aucune assertion, écrivent dans la vraie base s'ils sont lancés avec `manage.py shell` — non exécutés ici pour ne pas toucher `db.sqlite3` |
| Reproduction manuelle du flux paiement (DB mémoire) | 🔴 500 / `ModuleNotFoundError` confirmé (voir §3.1) |

### Frontend

| Commande | Résultat |
|---|---|
| `npm install` | ✅ OK (3 paquets ajoutés, lockfile cohérent) |
| `npm run build` (`tsc -b && vite build`) | ❌ **Échec, code de sortie 2**, 6 erreurs TypeScript avant même d'atteindre `vite build` : |

```
src/components/admin/AdminSidebar.tsx(62,29): error TS2503: Cannot find namespace 'JSX'.
src/pages/Home.tsx(11,9): error TS6133: 'categories' is declared but its value is never read.
src/pages/admin/Dashboard.tsx(4,10): error TS2440: Import declaration conflicts with local declaration of 'StatusPill'.
src/pages/public/Checkout.tsx(3,10): error TS6133: 'useQuery' is declared but its value is never read.
src/pages/vendeur/Dashboard.tsx(145,40): error TS6133: 'idx' is declared but its value is never read.
src/pages/vendeur/Products.tsx(241,11): error TS2719: Type 'Product | null' is not assignable to type 'Product | null'.
  (deux types "Product" différents coexistent — incompatibilité sur ProductImage : image, alt_text, order manquants)
```

| `npm run lint` | ⚠️ 41 problèmes (37 erreurs, 4 warnings) après correction des permissions du binaire `eslint` (`Permission denied` au premier essai — artefact du transfert d'archive) |
| `npm audit` | ⚠️ 2 vulnérabilités (1 modérée, 1 haute) sur `react-router`/`react-router-dom` : open redirect (CVE-2025-68470 bypass) + ReDoS. Correctif disponible mais breaking change (passage en v7) |

**Le build de production ne passe donc pas aujourd'hui en l'état.**

---

## 5. Méthodologie et limites

- Dépôt git : **un seul commit** (`043279e — état initial avant l'agent`), donc
  aucun historique de ce qui a changé n'est disponible pour comparaison. Le
  `git status` affiche ~192 fichiers "modifiés" mais il s'agit uniquement de
  différences de fin de ligne (LF→CRLF) introduites par le transfert de
  l'archive, pas de vrais changements de contenu (vérifié par `git diff` sur
  un échantillon).
- `backend/db.sqlite3` et `backend/.env` n'ont pas été modifiés ni lus en
  clair pour les secrets (valeurs type `SECRET_KEY` masquées avant lecture).
- `backend/.venv` fourni dans l'archive est un venv **Windows** (exécutables
  `.exe`), inutilisable tel quel sur Linux : un venv Linux séparé a été créé
  pour cet audit (`/home/claude/venv-audit`, hors du projet).
- Faute de temps, `invoices` (génération PDF) et le détail complet de
  `stores`/`subscriptions` n'ont été vérifiés que superficiellement (présence
  de routes), pas testés en exécution.
- Aucun fichier du projet n'a été modifié dans le cadre de cet audit.
