# PLAN — Modest Wear

Tâches ordonnées par priorité. Chaque tâche a un **critère de réussite
testable** — une commande ou une requête à exécuter, pas une impression.
Référence : voir `AUDIT.md` pour le détail des preuves.

---

## 🔴 P0 — Bloquant business (à faire avant tout le reste)

### P0.1 — Réparer le flux de validation de paiement
**Problème** : `apps/payments/services.py` n'existe pas ; `accept_payment_proof`
et `refuse_payment_proof` ne sont définis nulle part.
**Action** :
1. Créer `apps/payments/services.py` avec `accept_payment_proof(proof, by_user)`
   et `refuse_payment_proof(proof, by_user, reason)` :
   - `accept_payment_proof` doit : appeler `proof.accept(by_user=...)`,
     passer la commande à `Order.Status.PAIEMENT_VERIFIE`, puis appeler
     `apps.commissions.services.create_commissions_for_order(proof.payment.order)`.
   - `refuse_payment_proof` doit : appeler `proof.refuse(by_user=..., reason=...)`
     et repasser la commande en `Order.Status.EN_ATTENTE_PAIEMENT`.
2. Corriger `views_admin.py` : remplacer `proof.order` par `proof.payment.order`
   (3 occurrences) et `select_related("order", ...)` par
   `select_related("payment__order", "payment__order__user", "verified_by")`,
   et les filtres `order__number` / `order__user__email` par
   `payment__order__number` / `payment__order__user__email`.
**Critère de réussite** :
```
POST /api/admin/payments/proofs/<id>/accept/  → 200, proof.status == "accepte"
Commission.objects.filter(suborder__order=<cette commande>).count() > 0
GET  /api/admin/payments/proofs/  → 200 (plus de FieldError)
```
À valider avec un vrai test Django (`APITestCase`), pas seulement manuellement.

### P0.2 — Réparer le build frontend
**Problème** : `npm run build` échoue (code 2), 6 erreurs TypeScript.
**Action** :
1. `AdminSidebar.tsx:62` — importer `type { JSX }` depuis `'react'` ou typer
   autrement (`ReactElement`).
2. `pages/admin/Dashboard.tsx:4` — renommer l'import `StatusPill` en conflit
   avec une déclaration locale, ou retirer le doublon.
3. `pages/vendeur/Products.tsx:241` — unifier le type `Product` (il en existe
   deux définitions incompatibles) ; aligner `ProductImage` pour inclure
   `image`, `alt_text`, `order` partout où c'est attendu.
4. Nettoyer les imports/variables inutilisés : `Home.tsx:11` (`categories`),
   `Checkout.tsx:3` (`useQuery`), `vendeur/Dashboard.tsx:145` (`idx`).
**Critère de réussite** :
```
npm run build   → code de sortie 0, dossier dist/ généré
```

### P0.3 — Écrire au moins les tests critiques (aujourd'hui : zéro test)
**Action** : au minimum, un test automatisé Django (`APITestCase`) qui couvre
le cycle complet d'une commande :
- upload preuve → accept → commission créée → solde vendeur crédité (pending)
- `Order.status = livree` → solde débloqué en `available`
- refus de preuve avec motif obligatoire
**Critère de réussite** :
```
python manage.py test apps.payments apps.commissions apps.payouts
→ "Found N test(s)" avec N > 0, "OK" (0 failures)
```

---

## 🟠 P1 — Risques métier à clarifier/corriger

### P1.1 — Connecter le statut `SubOrder` au cycle de vie réel
**Problème** : `SubOrder.status` n'est jamais modifié (toujours `en_attente`).
**Action** : décider si le déblocage pending→available doit se faire au niveau
de l'`Order` global (comportement actuel) ou par `SubOrder` individuellement
(recommandé en marketplace multi-vendeurs). Mettre à jour `SubOrder.status`
dans les transitions pertinentes (expédition/livraison par vendeur).
**Critère de réussite** : un test qui crée une commande à 2 vendeurs, ne
marque qu'un `SubOrder` comme livré, et vérifie que seul son vendeur voit son
solde passer en `available` (l'autre reste en `pending`).

### P1.2 — Brancher (ou documenter l'absence de lien) `shipping` → `Order.status`
**Problème** : `add_tracking_event(status=DELIVERED)` ne touche jamais
`Order.status` ni `SubOrder.status`, donc le payout automatique ne se
déclenche jamais via ce chemin.
**Action** : soit appeler `move_pending_to_available` directement depuis
`add_tracking_event` quand `status == DELIVERED`, soit documenter clairement
que le workflow officiel passe uniquement par `AdminOrderStatusUpdateView`.
**Critère de réussite** : test qui appelle `add_tracking_event(shipment,
"livree")` et vérifie l'effet attendu (soit le déblocage du solde, soit
l'absence intentionnelle d'effet, documentée dans le code).

### P1.3 — Harmoniser les permissions du module payouts
**Action** : remplacer `IsAuthenticated` + `hasattr(...)` par la permission
`IsVendeur` existante (`apps/sellers/permissions.py`) dans `MyBalanceView`,
`MyLedgerView`, `MyPayoutsView`.
**Critère de réussite** : test qui authentifie un vendeur avec
`SellerProfile.status != "active"` et vérifie un 403 sur
`GET /api/seller/balance/`.

### P1.4 — Clarifier le calcul du `seller_payout_total`
**Action** : décider si `shipping_cost` doit être exclu du montant reversé au
vendeur (frais de port destinés à payer le transporteur, pas le vendeur), et
ajuster `create_commissions_for_order` en conséquence.
**Critère de réussite** : un test avec `shipping_cost > 0` vérifie que
`seller_payout_total` correspond au montant décidé (documenté dans le test).

### P1.5 — Remplacer `float()` par un parsing `Decimal` direct pour les montants
**Fichier** : `apps/disputes/views_admin.py` (`refund_amount`).
**Critère de réussite** : test avec un montant du type `"19.99"` qui vérifie
l'absence d'erreur d'arrondi binaire (`Decimal("19.99")` exact en base).

### P1.6 — Ajouter `dj-database-url` à `requirements.txt`
**Problème** : importé conditionnellement dans `base.py` mais absent du
fichier de dépendances → cassera au premier déploiement avec `DATABASE_URL`.
**Critère de réussite** :
```
DATABASE_URL=postgres://... python manage.py check  → ne lève pas ModuleNotFoundError
```

---

## 🟡 P2 — Nettoyage / dette technique

### P2.1 — Supprimer l'app `shipments` (legacy)
**Action** : confirmer par `grep -rn "apps.shipments\|apps\\.shipments"` qu'elle
n'est importée nulle part en dehors d'elle-même, puis la retirer de
`INSTALLED_APPS` et supprimer le dossier (après une migration de suppression
propre si une table existe déjà en base).
**Critère de réussite** : `python manage.py check` et `python manage.py test`
passent toujours après suppression ; aucune route ne pointait dessus (déjà
vérifié : `shipments` n'a pas de `urls.py`).

### P2.2 — Exposer `StockMovement` en lecture (au moins côté admin)
**Action** : ajouter un endpoint `GET /api/admin/stock/movements/` (ou
équivalent par produit/variante) et une page admin simple.
**Critère de réussite** : un restock ou une annulation de commande crée un
mouvement visible via cet endpoint.

### P2.3 — Finir `AdminSettings` et `AdminFactures` (frontend)
**Action** : ces deux pages admin sont les deux seules encore non
fonctionnelles sur 20. Prioriser `factures` si des factures vendeur doivent
être consultables depuis l'admin (l'app backend `invoices` existe déjà).
**Critère de réussite** : plus aucune route `/admin/*` listée dans `App.tsx`
ne pointe vers `AdminPlaceholder`, sauf le catch-all `*`.

### P2.4 — Mettre à jour la dépendance `react-router-dom`
**Problème** : vulnérabilité haute sévérité (open redirect, ReDoS).
**Action** : évaluer l'upgrade vers `react-router-dom@7.x` (breaking change) —
tester toutes les routes `/admin`, `/vendeur`, `/compte` après upgrade.
**Critère de réussite** : `npm audit` → 0 vulnérabilité haute/critique, et
`npm run build` + navigation manuelle sur les 3 espaces protégés fonctionnent.

### P2.5 — Dédupliquer `is_vendeur` dans `accounts/models.py`
**Critère de réussite** : une seule définition de la propriété ; aucun test
existant ne casse.

### P2.6 — Nettoyer `config/urls.py`
**Action** : reformater les lignes concaténées illisibles (probable artefact
de merge), sans changer le comportement.
**Critère de réussite** : `python manage.py check` passe, et chaque route
listée répond toujours au même code HTTP qu'avant (comparaison manuelle
avant/après sur quelques endpoints).

### P2.7 — Retirer `pnpm-workspace.yaml` orphelin
**Critère de réussite** : `npm install` et `npm run build` fonctionnent
toujours après suppression.

---

## 🟢 P3 — Mise à jour de la documentation interne

### P3.1 — Réécrire `ETAT_PROJET.md` (ou le supprimer au profit de ce PLAN.md)
**Action** : le document actuel contient des affirmations contredites par le
code dans les deux sens (voir `AUDIT.md` §0). Soit le mettre à jour
immédiatement après P0/P1, soit le remplacer par ce fichier + `AUDIT.md` comme
seule source de vérité jusqu'à la prochaine revue.
**Critère de réussite** : chaque case cochée `[x]` dans le document correspond
à un test automatisé qui passe (pas seulement à une lecture de code).

### P3.2 — Supprimer ou déplacer `audit-backend.txt`
**Action** : ce fichier n'est qu'un inventaire de tailles de fichiers, pas un
audit — le nom prête à confusion. Le renommer (`file-inventory.txt`) ou le
supprimer, `AUDIT.md` le remplace désormais.

### P3.3 — Config de production réelle
**Action** : écrire `config/settings/production.py` (actuellement vide) :
`DEBUG=False`, `DATABASE_URL` Postgres, stockage médias (S3/Cloudinary),
`EMAIL_BACKEND` SMTP réel.
**Critère de réussite** :
```
DJANGO_SETTINGS_MODULE=config.settings.production python manage.py check --deploy
→ pas d'erreur bloquante (warnings de sécurité acceptés/documentés)
```

---

## Ce qui n'a volontairement pas été inclus

Les endpoints d'approbation vendeurs, de modération produits, l'auto-move
payout sur livraison, les pages admin/vendeur/client React et le module
`disputes` fonctionnent déjà correctement (voir `AUDIT.md` §3.4) — ils ne sont
pas dans ce plan, qui se concentre sur les écarts réels entre l'état déclaré
et l'état constaté.
