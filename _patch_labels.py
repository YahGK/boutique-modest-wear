import pathlib

p = pathlib.Path(r"C:\Users\Wix\Documents\boutique\frontend\src\pages\admin\Commissions.tsx")
txt = p.read_text(encoding="utf-8")

replacements = [
    (
        "Suivi produit par produit des commissions dues par chaque boutique, paiement individuel ou regroupé en une preuve, validation manuelle.",
        "Suivi des commissions que chaque vendeur doit à la plateforme : preuves envoyées par le vendeur (par produit ou regroupées), vérification et validation par l’admin."
    ),
    (
        "Finances · Registre & Vérification",
        "Finances · Contrôle des paiements vendeurs"
    ),
    (
        "+ Paiement par produit",
        "+ Saisir une preuve reçue (hors ligne)"
    ),
    (
        "+ Paiement regroupé (un seul coup)",
        "+ Saisir un règlement groupé (hors ligne)"
    ),
    (
        "Commission totale",
        "Commission due par le vendeur"
    ),
    (
        "Payée & validée",
        "Payée par le vendeur"
    ),
    (
        "Reste à recevoir",
        "Reste dû par le vendeur"
    ),
    (
        "Preuve envoyée",
        "Preuve envoyée par le vendeur"
    ),
    (
        "Ma commission",
        "Commission due"
    ),
    (
        "Paiement par produit",
        "Preuve pour un produit"
    ),
    (
        "Paiement regroupé (un seul coup)",
        "Preuve regroupée (plusieurs produits)"
    ),
    (
        "Enregistrer la preuve",
        "Enregistrer la preuve reçue"
    ),
    (
        "Une preuve n’est jamais validée automatiquement.",
        "Le vendeur a envoyé cette preuve : à vous de vérifier et valider ou refuser."
    ),
]

for old, new in replacements:
    if old in txt:
        txt = txt.replace(old, new)

p.write_text(txt, encoding="utf-8")
print("Commissions.tsx libellés corrigés (rôle admin = vérification)")