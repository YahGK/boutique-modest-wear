from django.db import migrations


def duplicate_methods_to_stores(apps, schema_editor):
    """Duplique chaque PaymentMethod legacy (store=None) vers TOUTES les boutiques."""
    PaymentMethod = apps.get_model("payments", "PaymentMethod")
    SellerStore = apps.get_model("stores", "SellerStore")

    legacy = list(PaymentMethod.objects.filter(store__isnull=True))
    if not legacy:
        print("[migration] Aucune methode legacy a dupliquer")
        return

    stores = list(SellerStore.objects.all())
    if not stores:
        print("[migration] Aucune boutique existante")
        return

    created = 0
    for store in stores:
        for method in legacy:
            if PaymentMethod.objects.filter(store=store, code=method.code).exists():
                continue
            PaymentMethod.objects.create(
                store=store,
                name=method.name,
                code=method.code,
                logo=method.logo,
                description=method.description,
                instructions=method.instructions,
                payment_details=method.payment_details,
                legacy_method=method.legacy_method,
                account_number=method.account_number,
                account_name=method.account_name,
                is_active=method.is_active,
                display_order=method.display_order,
            )
            created += 1
    print(f"[migration] {created} methode(s) dupliquee(s) vers {len(stores)} boutique(s)")


def reverse_noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("payments", "0005_paymentmethod_store"),
        ("stores", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(duplicate_methods_to_stores, reverse_noop),
    ]