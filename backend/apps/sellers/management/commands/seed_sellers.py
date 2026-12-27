"""
Seed des vendeurs de test + candidatures en divers états.
Usage : python manage.py seed_sellers
"""
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from apps.products.models import Category
from apps.sellers.models import SellerApplication, SellerProfile
from apps.stores.models import SellerStore

User = get_user_model()


class Command(BaseCommand):
    help = "Crée 2 vendeurs + 3 candidatures de test."

    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING("=== Seed sellers ==="))

        # === Vendeur 1 (actif + boutique) ===
        v1_user, created = User.objects.get_or_create(
            email="vendeur1@test.com",
            defaults={
                "username": "vendeur1",
                "role": User.Role.VENDEUR,
                "phone": "+33600000091",
                "email_verified": True,
            },
        )
        if created:
            v1_user.set_password("Vendeur123!Test")
            v1_user.save()

        v1_profile, _ = SellerProfile.objects.get_or_create(
            user=v1_user,
            defaults={
                "commercial_name": "Maison Al-Andalus",
                "manager_name": "Yasmine H.",
                "email": "vendeur1@test.com",
                "phone": "+33600000091",
                "country": "France",
                "city": "Paris",
                "address": "12 rue de la Mode, 75001 Paris",
                "description": "Mode pudique élégante et raffinée.",
                "status": SellerProfile.Status.ACTIVE,
            },
        )
        v1_store, _ = SellerStore.objects.get_or_create(
            seller=v1_profile,
            defaults={
                "name": "Maison Al-Andalus",
                "description": "Boutique de mode pudique — vêtements et accessoires.",
            },
        )
        abaya = Category.objects.filter(slug="abaya").first()
        hijab = Category.objects.filter(slug="hijab").first()
        if abaya:
            v1_store.categories.add(abaya)
        if hijab:
            v1_store.categories.add(hijab)

        self.stdout.write(f"  Vendeur 1 : {v1_profile.commercial_name} → store /{v1_store.slug}")

        # === Vendeur 2 (actif + boutique) ===
        v2_user, created = User.objects.get_or_create(
            email="vendeur2@test.com",
            defaults={
                "username": "vendeur2",
                "role": User.Role.VENDEUR,
                "phone": "+33600000092",
                "email_verified": True,
            },
        )
        if created:
            v2_user.set_password("Vendeur123!Test")
            v2_user.save()

        v2_profile, _ = SellerProfile.objects.get_or_create(
            user=v2_user,
            defaults={
                "commercial_name": "Atelier Nour",
                "manager_name": "Nour B.",
                "email": "vendeur2@test.com",
                "phone": "+33600000092",
                "country": "France",
                "city": "Lyon",
                "address": "5 avenue des Créateurs, 69001 Lyon",
                "description": "Cosmétiques naturels et accessoires.",
                "status": SellerProfile.Status.ACTIVE,
            },
        )
        v2_store, _ = SellerStore.objects.get_or_create(
            seller=v2_profile,
            defaults={
                "name": "Atelier Nour",
                "description": "Beauté naturelle et accessoires élégants.",
            },
        )
        cosmetique_nat = Category.objects.filter(slug="cosmetiques-naturels").first()
        if cosmetique_nat:
            v2_store.categories.add(cosmetique_nat)

        self.stdout.write(f"  Vendeur 2 : {v2_profile.commercial_name} → store /{v2_store.slug}")

        # === Candidatures en divers états ===
        SellerApplication.objects.get_or_create(
            email="candidat1@test.com",
            defaults={
                "commercial_name": "Boutique En Attente",
                "manager_name": "Karim L.",
                "phone": "+33600000093",
                "country": "France",
                "city": "Marseille",
                "address": "1 rue du Port, 13001 Marseille",
                "activity_description": "Vêtements traditionnels pour hommes.",
                "status": SellerApplication.Status.PENDING,
            },
        )

        SellerApplication.objects.get_or_create(
            email="candidat2@test.com",
            defaults={
                "commercial_name": "Cosmétiques Naturels Bio",
                "manager_name": "Leila M.",
                "phone": "+33600000094",
                "country": "Belgique",
                "city": "Bruxelles",
                "address": "10 rue des Soins, 1000 Bruxelles",
                "activity_description": "Cosmétiques naturels bio et soins visage.",
                "status": SellerApplication.Status.IN_REVIEW,
            },
        )

        SellerApplication.objects.get_or_create(
            email="candidat3@test.com",
            defaults={
                "commercial_name": "Candidature Refusée",
                "manager_name": "Test Refusé",
                "phone": "+33600000095",
                "country": "France",
                "city": "Paris",
                "address": "0 rue Inexistante",
                "activity_description": "Candidature de test refusée.",
                "status": SellerApplication.Status.REJECTED,
                "rejection_reason": "Documents justificatifs manquants.",
            },
        )

        self.stdout.write(self.style.SUCCESS("=== Seed sellers terminé ==="))
