from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.orders.models import Order


class Command(BaseCommand):
    help = "Purge les commandes archivees dont archive_expires_at est depasse. Dry-run par defaut."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Applique reellement la purge (anonymisation)")
        parser.add_argument("--older-than-days", type=int, default=0, help="Ne purge que les archives plus vieilles que N jours")

    def handle(self, *args, **options):
        now = timezone.now()
        qs = Order.objects.filter(archived_at__isnull=False, archive_expires_at__lte=now)

        if options["older_than_days"] > 0:
            from datetime import timedelta
            threshold = now - timedelta(days=options["older_than_days"])
            qs = qs.filter(archived_at__lte=threshold)

        # Protection : commandes avec litige ouvert (si le modele Dispute existe)
        try:
            from apps.disputes.models import Dispute
            open_disputes = Dispute.objects.exclude(
                status__in=["resolved", "closed", "rejected", "refused"]
            )
            protected_order_ids = set(open_disputes.values_list("order_id", flat=True))
            qs = qs.exclude(id__in=protected_order_ids)
            self.stdout.write(f"Commandes protegees par litiges ouverts : {len(protected_order_ids)}")
        except Exception:
            self.stdout.write("Aucun modele Dispute utilise — pas de protection litiges.")

        count = qs.count()
        self.stdout.write(f"Commandes archivees expirees eligibles : {count}")

        if count == 0:
            self.stdout.write(self.style.SUCCESS("Rien a purger."))
            return

        if not options["force"]:
            for o in qs[:20]:
                self.stdout.write(f"  [dry-run] {o.number} | archived={o.archived_at} | expires={o.archive_expires_at}")
            if count > 20:
                self.stdout.write(f"  ... et {count - 20} autres.")
            self.stdout.write(self.style.WARNING(
                "Dry-run. Relance avec --force pour appliquer."
            ))
            return

        # Anonymisation (pas de suppression pour preserver les ecritures comptables)
        anonymized = 0
        for o in qs:
            o.shipping_address_snapshot = {"anonymized": True}
            o.billing_address_snapshot = {"anonymized": True}
            o.internal_note = "[anonymized]"
            o.save(update_fields=["shipping_address_snapshot", "billing_address_snapshot", "internal_note"])
            anonymized += 1

        self.stdout.write(self.style.SUCCESS(
            f"Anonymise {anonymized} commande(s). Les ecritures comptables (Order, Payment, Commission) sont conservees."
        ))
