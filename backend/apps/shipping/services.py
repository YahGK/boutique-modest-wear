"""
Services shipping : calcul des frais, création d'expédition, suivi.
Toutes les opérations financières passent par ici.
"""
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from .models import Shipment, ShipmentItem, ShippingMethod, TrackingEvent


def calculate_shipping_cost(zone_id: int, weight_kg: Decimal, method_id: int | None = None) -> Decimal:
    """
    Calcule les frais de livraison pour une zone + un poids.

    - Si `method_id` est fourni : utilise cette méthode (et vérifie qu'elle couvre la zone + le poids)
    - Sinon : prend la première méthode active pour cette zone qui couvre le poids
    - Retourne Decimal("0") si aucune méthode n'est trouvée (frais offerts par défaut)
    """
    weight_kg = Decimal(str(weight_kg or 0))
    qs = ShippingMethod.objects.filter(zone_id=zone_id, is_active=True)

    if method_id:
        method = qs.filter(pk=method_id).first()
        if not method:
            raise ValueError("Méthode de livraison introuvable ou inactive pour cette zone.")
    else:
        method = qs.filter(min_weight_kg__lte=weight_kg, max_weight_kg__gte=weight_kg).first()
        if not method:
            method = qs.first()
        if not method:
            return Decimal("0")

    if method.pricing_type == ShippingMethod.PricingType.FLAT:
        return method.flat_price
    # weight
    return (method.price_per_kg * weight_kg).quantize(Decimal("0.01"))


def add_tracking_event(shipment: Shipment, status: str, location: str = "", description: str = "", occurred_at=None):
    """Ajoute un événement de suivi + met à jour le statut du shipment."""
    if occurred_at is None:
        occurred_at = timezone.now()
    event = TrackingEvent.objects.create(
        shipment=shipment, status=status, location=location,
        description=description, occurred_at=occurred_at,
    )
    shipment.status = status
    if status == Shipment.Status.SHIPPED and not shipment.shipped_at:
        shipment.shipped_at = occurred_at
    if status == Shipment.Status.DELIVERED and not shipment.delivered_at:
        shipment.delivered_at = occurred_at
    shipment.save(update_fields=["status", "shipped_at", "delivered_at", "updated_at"])
    return event


@transaction.atomic
def create_shipment(order, order_items, carrier=None, shipping_method=None, tracking_number="", shipping_cost=None, created_by=None, notes=""):
    """
    Crée une expédition regroupant `order_items` (liste d'OrderItem déjà validés comme
    appartenant à `order`).
    """
    if not order_items:
        raise ValueError("Aucun article à expédier.")

    total_weight = sum((Decimal(str(getattr(oi, "weight_kg", 0) or 0)) * oi.quantity for oi in order_items), Decimal("0"))

    if shipping_cost is None:
        shipping_cost = Decimal("0")

    shipment = Shipment.objects.create(
        order=order,
        carrier=carrier,
        shipping_method=shipping_method,
        tracking_number=tracking_number or "",
        shipping_cost=shipping_cost,
        total_weight=total_weight,
        created_by=created_by,
        notes=notes or "",
    )
    ShipmentItem.objects.bulk_create([
        ShipmentItem(shipment=shipment, order_item=oi, quantity=oi.quantity)
        for oi in order_items
    ])
    return shipment