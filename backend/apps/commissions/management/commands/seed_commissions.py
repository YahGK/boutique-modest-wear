from decimal import Decimal
from django.core.management.base import BaseCommand
from apps.commissions.models import CommissionRule


class Command(BaseCommand):
    help = "Seed la règle de commission par défaut (10%)."

    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING("=== Seed commissions ==="))

        rule, created = CommissionRule.objects.get_or_create(
            name="Commission par défaut",
            defaults={
                "description": "Règle globale de 10% sur toutes les ventes",
                "rule_type": CommissionRule.RuleType.PERCENT,
                "rate_percent": Decimal("10.00"),
                "fixed_amount": Decimal("0"),
                "priority": 0,
                "is_active": True,
            },
        )
        self.stdout.write(
            f"  Règle par défaut : {'créée' if created else 'existe déjà'}"
        )
        self.stdout.write(self.style.SUCCESS("=== Terminé ==="))
