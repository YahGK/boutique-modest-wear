from decimal import Decimal
from django.core.management.base import BaseCommand
from apps.subscriptions.models import SubscriptionPlan


class Command(BaseCommand):
    help = "Seed les 3 formules d'abonnement (Gratuit / Standard / Premium)."

    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING("=== Seed subscriptions ==="))

        plans = [
            {
                "name": "Gratuit",
                "price": Decimal("0"),
                "duration_days": 365,
                "max_products": 5,
                "features": ["5 produits", "Support par email", "Statistiques de base"],
                "order": 1,
            },
            {
                "name": "Standard",
                "price": Decimal("19.90"),
                "duration_days": 30,
                "max_products": 50,
                "features": ["50 produits", "Statistiques détaillées",
                             "Support prioritaire", "Mise en avant boutique"],
                "order": 2,
            },
            {
                "name": "Premium",
                "price": Decimal("49.90"),
                "duration_days": 30,
                "max_products": 500,
                "features": ["Produits illimités", "Statistiques avancées",
                             "Support dédié", "Badge Premium",
                             "Priorité dans le catalogue"],
                "order": 3,
            },
        ]

        created = 0
        for p in plans:
            obj, was_created = SubscriptionPlan.objects.update_or_create(
                name=p["name"], defaults=p
            )
            if was_created:
                created += 1
        self.stdout.write(f"  Formules créées : {created} / {len(plans)}")
        self.stdout.write(self.style.SUCCESS("=== Terminé ==="))
