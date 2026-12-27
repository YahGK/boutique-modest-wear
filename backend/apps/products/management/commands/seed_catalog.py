"""
Seed un catalogue de démonstration complet.
Usage : python manage.py seed_catalog
Idempotent : peut être relancé sans dupliquer.
"""
from decimal import Decimal
from django.core.management.base import BaseCommand
from apps.products.models import Category, Occasion, Size, Color, Product, ProductVariant
from apps.promotions.models import Coupon


class Command(BaseCommand):
    help = "Seed un catalogue de démonstration (couleurs, tailles, catégories, produits, coupon)."

    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING("=== Seeding catalogue ==="))

        # --- Couleurs ---
        colors_data = ["Noir", "Beige", "Terracotta", "Blanc cassé", "Vert olive"]
        colors = {}
        for name in colors_data:
            obj, _ = Color.objects.get_or_create(name=name)
            colors[name] = obj
        self.stdout.write(f"  Couleurs      : {len(colors)}")

        # --- Tailles ---
        sizes_data = [
            ("S", "adulte", 1), ("M", "adulte", 2),
            ("L", "adulte", 3), ("XL", "adulte", 4),
            ("4A", "enfant", 1), ("6A", "enfant", 2),
            ("8A", "enfant", 3), ("10A", "enfant", 4),
            ("TU", "unique", 1),
        ]
        sizes = {}
        for name, stype, order in sizes_data:
            obj, _ = Size.objects.get_or_create(
                name=name, size_type=stype, defaults={"order": order}
            )
            sizes[name] = obj
        self.stdout.write(f"  Tailles       : {len(sizes)}")

        # --- Catégories ---
        categories_data = [
            "Abaya", "Caftan", "Jilbeb", "Hijab", "Khimar",
            "Djellaba", "Qamis", "Kufi", "Accessoires",
        ]
        categories = {}
        for name in categories_data:
            obj, _ = Category.objects.get_or_create(name=name)
            categories[name] = obj
        self.stdout.write(f"  Catégories    : {len(categories)}")

        # --- Occasions ---
        occasions_data = ["Mariage", "Prière", "Quotidien", "Sport", "Plage", "Fête"]
        occasions = {}
        for name in occasions_data:
            obj, _ = Occasion.objects.get_or_create(name=name)
            occasions[name] = obj
        self.stdout.write(f"  Occasions     : {len(occasions)}")

        # --- Produits ---
        products_data = [
            {
                "name": "Abaya Dubai",
                "genre": "femme",
                "description": "Abaya élégante brodée, coupe fluide et raffinée. Parfaite pour les grandes occasions.",
                "short_description": "Abaya brodée, coupe fluide",
                "base_price": Decimal("89.99"),
                "promo_price": None,
                "requires_measurements": True,
                "is_child_size": False,
                "sleeve": "longue",
                "category_names": ["Abaya"],
                "occasion_names": ["Prière", "Quotidien", "Fête"],
                "variants": [("M", "Noir", 5), ("L", "Beige", 3)],
            },
            {
                "name": "Caftan Marocain",
                "genre": "femme",
                "description": "Caftan traditionnel marocain avec finitions dorées.",
                "short_description": "Caftan traditionnel brodé",
                "base_price": Decimal("149.99"),
                "promo_price": Decimal("129.99"),
                "requires_measurements": True,
                "is_child_size": False,
                "sleeve": "longue",
                "category_names": ["Caftan"],
                "occasion_names": ["Mariage", "Fête"],
                "variants": [("S", "Terracotta", 2), ("M", "Noir", 4)],
            },
            {
                "name": "Hijab Jersey Premium",
                "genre": "femme",
                "description": "Hijab en jersey premium, doux et opaque. Se porte tous les jours.",
                "short_description": "Hijab jersey premium, opaque",
                "base_price": Decimal("12.99"),
                "promo_price": None,
                "requires_measurements": False,
                "is_child_size": False,
                "sleeve": "na",
                "category_names": ["Hijab"],
                "occasion_names": ["Quotidien", "Prière"],
                "variants": [("TU", "Noir", 20), ("TU", "Beige", 15), ("TU", "Blanc cassé", 10)],
            },
            {
                "name": "Qamis Homme",
                "genre": "homme",
                "description": "Qamis homme coupe droite, tissu respirant.",
                "short_description": "Qamis coupe droite",
                "base_price": Decimal("69.99"),
                "promo_price": None,
                "requires_measurements": True,
                "is_child_size": False,
                "sleeve": "longue",
                "category_names": ["Qamis"],
                "occasion_names": ["Prière", "Quotidien"],
                "variants": [("L", "Blanc cassé", 6), ("XL", "Noir", 4)],
            },
            {
                "name": "Abaya Fille 8 ans",
                "genre": "enfant",
                "description": "Abaya pour fille, coupe simple et confortable.",
                "short_description": "Abaya enfant",
                "base_price": Decimal("39.99"),
                "promo_price": None,
                "requires_measurements": True,
                "is_child_size": True,
                "child_age_min": 6,
                "child_age_max": 10,
                "sleeve": "longue",
                "category_names": ["Abaya"],
                "occasion_names": ["Prière", "Quotidien"],
                "variants": [("8A", "Noir", 3), ("10A", "Beige", 2)],
            },
            {
                "name": "Broche Hijab Dorée",
                "genre": "mixte",
                "description": "Broche décorative pour maintenir le hijab.",
                "short_description": "Broche hijab dorée",
                "base_price": Decimal("5.99"),
                "promo_price": None,
                "requires_measurements": False,
                "is_child_size": False,
                "sleeve": "na",
                "category_names": ["Accessoires"],
                "occasion_names": ["Quotidien", "Fête"],
                "variants": [("TU", "Noir", 30)],
            },
        ]

        created_count = 0
        for pdata in products_data:
            cat_names = pdata.pop("category_names")
            occ_names = pdata.pop("occasion_names")
            variants_data = pdata.pop("variants")
            name = pdata.pop("name")

            product, created = Product.objects.get_or_create(name=name, defaults=pdata)
            if created:
                created_count += 1
            product.categories.set([categories[c] for c in cat_names])
            product.occasions.set([occasions[o] for o in occ_names])

            for size_name, color_name, stock in variants_data:
                ProductVariant.objects.get_or_create(
                    product=product,
                    size=sizes[size_name],
                    color=colors[color_name],
                    defaults={"stock": stock, "is_active": True},
                )

        self.stdout.write(f"  Produits créés : {created_count} / {len(products_data)}")

        # --- Coupon ---
        _, created = Coupon.objects.get_or_create(
            code="SOL5",
            defaults={
                "description": "Remise de bienvenue 5%",
                "discount_type": Coupon.DiscountType.PERCENT,
                "discount_value": Decimal("5"),
                "is_active": True,
            },
        )
        self.stdout.write(f"  Coupon SOL5    : {'créé' if created else 'existe déjà'}")

        self.stdout.write(self.style.SUCCESS("=== Catalogue seedé ==="))
