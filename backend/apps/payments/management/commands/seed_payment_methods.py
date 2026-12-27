from django.core.management.base import BaseCommand
from apps.payments.models import PaymentMethod


class Command(BaseCommand):
    help = "Seed initial payment methods (Waafi, D-Money, CACBank) - inactive, admin must configure details"

    def handle(self, *args, **options):
        seeds = [
            ("waafi",   "Waafi",   "mobile_money", 1),
            ("d_money", "D-Money", "mobile_money", 2),
            ("cacbank", "CACBank", "virement",     3),
        ]
        created = 0
        for code, name, legacy, order in seeds:
            obj, was_created = PaymentMethod.objects.get_or_create(
                code=code,
                defaults={
                    "name": name,
                    "legacy_method": legacy,
                    "display_order": order,
                    "is_active": False,
                    "payment_details": "",
                    "description": "",
                    "instructions": "",
                },
            )
            if was_created:
                created += 1
                self.stdout.write(self.style.SUCCESS(f"+ {name} ({code}) - inactif a configurer"))
        self.stdout.write(self.style.SUCCESS(f"Seed OK : {created} cree(s)"))
