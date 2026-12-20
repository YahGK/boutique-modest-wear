"""
Test end-to-end du remboursement de litige (etape 8C).
Cree : vendeur -> suborder -> orderitem -> commande -> credit pending -> litige -> resolve -> check balance.
"""
from decimal import Decimal

from apps.accounts.models import User
from apps.orders.models import Order, SubOrder, OrderItem
from apps.sellers.models import SellerProfile
from apps.products.models import Product
from apps.payouts.models import SellerBalance, SellerLedgerEntry
from apps.payouts.services import credit_seller_pending, get_or_create_balance
from apps.disputes.models import Dispute
from apps.disputes.services import process_refund

# 1. Vendeur (seed_sellers en a cree 2)
seller = SellerProfile.objects.first()
print(f"SELLER: {seller.commercial_name} (id={seller.id})")

# 2. Client
client = User.objects.get(email="client-test@test.com")

# 3. Commande
order = Order.objects.get(number="CMD-TEST-0001")

# 4. SubOrder pour ce vendeur (si pas deja)
sub, _ = SubOrder.objects.get_or_create(
    order=order,
    seller=seller,
    defaults={
        "number": "SUB-TEST-0001",
        "status": SubOrder.Status.CONFIRMEE if hasattr(SubOrder, "Status") and hasattr(SubOrder.Status, "CONFIRMEE") else "confirmee",
        "subtotal": Decimal("100.00"),
        "discount_total": Decimal("0.00"),
        "shipping_cost": Decimal("5.90"),
        "total": Decimal("105.90"),
        "commission_total": Decimal("10.00"),
        "seller_payout_total": Decimal("90.00"),
    },
)
print(f"SUBORDER: {sub.number} | seller_payout_total={sub.seller_payout_total}")

# 5. OrderItem dans ce suborder (si pas deja)
prod = Product.objects.first()
item, _ = OrderItem.objects.get_or_create(
    suborder=sub,
    product=prod,
    defaults={
        "order": order,
        "product_name": prod.name,
        "quantity": 1,
        "unit_price": Decimal("100.00"),
        "line_total": Decimal("100.00"),
    },
)
print(f"ORDER_ITEM: id={item.id} | {item.product_name}")

# 6. Crediter le vendeur en pending (simulation paiement accepte)
balance = get_or_create_balance(seller)
# Reset pour test propre (optionnel)
balance.pending_amount = Decimal("0.00")
balance.available_amount = Decimal("0.00")
balance.total_earned = Decimal("0.00")
balance.total_paid_out = Decimal("0.00")
balance.save()

credit_seller_pending(
    seller, Decimal("90.00"),
    order=order, suborder=sub,
    note="Test refund",
)
balance.refresh_from_db()
print(f"BALANCE AVANT: pending={balance.pending_amount} available={balance.available_amount}")

# 7. Creer un litige sur cet item
dispute = Dispute.objects.create(
    user=client,
    order=order,
    suborder=sub,
    order_item=item,
    type=Dispute.Type.ENDOMMAGE,
    subject="Article endommage",
    description="Coussin dechire a la reception",
)
print(f"DISPUTE: id={dispute.id} | {dispute.subject}")

# 8. Resoudre avec remboursement 10 EUR
dispute.mark_resolved(
    resolution=Dispute.Resolution.REMBOURSEMENT_PARTIEL,
    note="Remboursement 10 EUR accorde",
    refund_amount=Decimal("10.00"),
    by_user=User.objects.get(email="admin@boutique.test"),
)
print(f"DISPUTE RESOLUE: refund_amount={dispute.refund_amount}")

# 9. Process refund
entries = process_refund(dispute, by_user=User.objects.get(email="admin@boutique.test"))
print(f"REFUND ENTRIES: {len(entries)}")
for e in entries:
    print(f"  - entry id={e.id} | seller={e.seller.commercial_name} | amount={e.amount}")

# 10. Check balance apres
balance.refresh_from_db()
print(f"BALANCE APRES: pending={balance.pending_amount} available={balance.available_amount}")

# 11. Verifier ledger
refund_entries = SellerLedgerEntry.objects.filter(
    entry_type=SellerLedgerEntry.EntryType.REFUND_DEBIT,
    seller=seller,
)
print(f"LEDGER REFUND DEBIT TOTAL: {refund_entries.count()} entries")
for e in refund_entries:
    print(f"  - {e.amount} | {e.note}")

print("")
print("=== RESUME ===")
print(f"Attendu: pending 90 -> {balance.pending_amount} | refund 10 EUR -> pending -10")
print(f"Resultat: pending={balance.pending_amount} (si = 80.00 OK)")