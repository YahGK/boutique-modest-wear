"""
Test end-to-end shipping :
1. Crée (ou met à jour) un client de test
2. Crée une commande minimale pour ce client
3. Crée une expédition sur cette commande
4. Affiche les IDs pour tester l'API ensuite
"""
from decimal import Decimal
from apps.accounts.models import User
from apps.orders.models import Order
from apps.shipping.models import Shipment, Carrier

# 1. Client de test (mot de passe toujours réappliqué)
client, created = User.objects.get_or_create(
    email="client-test@test.com",
    defaults={
        "role": "client",
        "first_name": "Test",
        "last_name": "Client",
    },
)
client.set_password("Test123!Test")
client.save()
print(f"CLIENT: {client.email} | id={client.id} | created={created}")

# 2. Order (adresse dans shipping_address_snapshot)
status_value = list(Order.Status.choices)[0][0]
order, order_created = Order.objects.get_or_create(
    number="CMD-TEST-0001",
    defaults={
        "user": client,
        "status": status_value,
        "currency": "EUR",
        "subtotal": Decimal("100.00"),
        "discount_total": Decimal("0.00"),
        "shipping_cost": Decimal("5.90"),
        "total": Decimal("105.90"),
        "shipping_address_snapshot": {
            "first_name": "Test",
            "last_name": "Client",
            "address": "1 rue Test",
            "city": "Paris",
            "postal_code": "75001",
            "country": "FR",
            "phone": "0600000000",
        },
    },
)
print(f"ORDER: {order.number} | id={order.id} | status={order.status} | created={order_created}")

# 3. Shipment (sur le premier carrier)
carrier = Carrier.objects.first()
shipment = Shipment.objects.create(
    order=order,
    carrier=carrier,
    tracking_number="TEST123",
    shipping_cost=Decimal("5.90"),
)
print(f"SHIPMENT: {shipment.number} | id={shipment.id} | carrier={carrier.name if carrier else None}")
print(f"TRACKING: {shipment.tracking_number} | status={shipment.status}")

print("")
print("=== INFOS POUR TEST API ===")
print(f"Email    : client-test@test.com")
print(f"Password : Test123!Test")
print(f"Order    : {order.number}")