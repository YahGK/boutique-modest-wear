from django.core.management.base import BaseCommand
from django.core.mail import send_mail
from django.conf import settings


class Command(BaseCommand):
    help = "Envoie un email de test via le backend SMTP configure."

    def add_arguments(self, parser):
        parser.add_argument("to", type=str, help="Destinataire")

    def handle(self, *args, **options):
        recipient = options["to"]
        sent = send_mail(
            subject="Test SMTP - Modest Wear",
            message="Email de test depuis le backend de production.",
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient],
            fail_silently=False,
        )
        self.stdout.write(self.style.SUCCESS(f"OK envoye ({sent}) a {recipient}"))
