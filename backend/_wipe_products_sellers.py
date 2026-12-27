from django.db import transaction
from django.db.models import ProtectedError

from apps.orders.models import Order
from apps.products.models import Product
from apps.sellers.models import SellerProfile, SellerApplication
from apps.stores.models import SellerStore

print("=" * 55)
print("  EFFACEMENT — Produits, Boutiques, Vendeurs")
print("=" * 55)
print(f"  Commandes         : {Order.objects.count()}")
print(f"  Produits          : {Product.objects.count()}")
print(f"  Boutiques         : {SellerStore.objects.count()}")
print(f"  Vendeurs (profil) : {SellerProfile.objects.count()}")
print(f"  Candidatures      : {SellerApplication.objects.count()}")
print("=" * 55)
print()
print("  ⚠️  Les commandes, paiements, commissions, preuves")
print("      et mesures seront AUSSI supprimés (cascade).")
print("      Les comptes Users sont conservés.")
print()

answer = input("  Tape OUI pour confirmer : ")
if answer.strip().upper() != "OUI":
    print("\nAnnulé.")
    raise SystemExit(0)

try:
    with transaction.atomic():
        n1, _ = Order.objects.all().delete()
        print(f"\n  ✓ Commandes supprimées (cascade) : {n1} objets")

        n2, _ = Product.objects.all().delete()
        print(f"  ✓ Produits supprimés (cascade)  : {n2} objets")

        n3, _ = SellerStore.objects.all().delete()
        print(f"  ✓ Boutiques supprimées          : {n3} objets")

        n4, _ = SellerProfile.objects.all().delete()
        print(f"  ✓ Vendeurs supprimés (cascade)  : {n4} objets")

        n5, _ = SellerApplication.objects.all().delete()
        print(f"  ✓ Candidatures supprimées       : {n5} objets")

except ProtectedError as e:
    print("\n  ❌ Un objet bloque la suppression (FK PROTECT) :")
    for o in list(e.protected_objects)[:10]:
        print(f"     - {type(o).__name__} #{getattr(o, 'pk', '?')}")
    print("     → Transaction annulée, rien n'a été supprimé.")
    raise SystemExit(1)

print("\n  ✅ Base nettoyée.")
