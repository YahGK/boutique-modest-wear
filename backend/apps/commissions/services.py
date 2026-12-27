from decimal import Decimal
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from .models import CommissionRule, Commission


def get_commission_rule(seller, category=None):
    now = timezone.now()
    qs = CommissionRule.objects.filter(is_active=True)
    qs = qs.filter(Q(valid_from__isnull=True) | Q(valid_from__lte=now))
    qs = qs.filter(Q(valid_to__isnull=True) | Q(valid_to__gte=now))
    rules = list(qs.order_by("-priority", "-created_at"))
    best = None
    best_score = -1
    for r in rules:
        seller_match = (r.seller_id == (seller.id if seller else None))
        cat_match = (r.category_id == (category.id if category else None))
        if seller_match and cat_match:
            score = 4
        elif seller_match and r.category_id is None:
            score = 3
        elif r.seller_id is None and cat_match:
            score = 2
        elif r.seller_id is None and r.category_id is None:
            score = 1
        else:
            continue
        if score > best_score:
            best_score = score
            best = r
    return best


def compute_commission_amount(rule, base_amount):
    if not rule:
        # Fallback 10% (defaut cahier des charges) quand aucune regle ne matche
        return (Decimal(base_amount) * Decimal("0.10")).quantize(Decimal("0.01"))
    if rule.rule_type == CommissionRule.RuleType.PERCENT:
        return (Decimal(base_amount) * rule.rate_percent / Decimal("100")).quantize(Decimal("0.01"))
    return rule.fixed_amount


@transaction.atomic
def create_commissions_for_order(order):
    """
    Pour chaque SubOrder : crée les commissions par ligne, met à jour
    commission_total et seller_payout_total, puis crédite le pending du vendeur.
    """
    total_commission = Decimal("0.00")
    for suborder in order.suborders.all():
        sub_commission = Decimal("0.00")
        for item in suborder.items.all():
            category = item.product.categories.first()
            rule = get_commission_rule(suborder.seller, category)
            base = item.line_total
            amt = compute_commission_amount(rule, base)
            if amt > 0:
                Commission.objects.create(
                    order=order, suborder=suborder, seller=suborder.seller,
                    rule=rule, base_amount=base,
                    rate_applied=(rule.rate_percent if rule and rule.rule_type == CommissionRule.RuleType.PERCENT else Decimal("0")),
                    fixed_applied=(rule.fixed_amount if rule and rule.rule_type == CommissionRule.RuleType.FIXED else Decimal("0")),
                    amount=amt,
                    note=f"Commission sur {item.product_name} (x{item.quantity})",
                )
                sub_commission += amt
        suborder.commission_total = sub_commission
        suborder.seller_payout_total = (suborder.total - sub_commission).quantize(Decimal("0.01"))
        suborder.save(update_fields=["commission_total", "seller_payout_total"])
        total_commission += sub_commission

        # Crédit du pending au vendeur (hors plateforme : seller=null → pas de crédit)
        if suborder.seller and suborder.seller_payout_total > 0:
            from apps.payouts.services import credit_seller_pending
            credit_seller_pending(
                suborder.seller, suborder.seller_payout_total,
                order=order, suborder=suborder,
                note=f"Vente {suborder.number} (en attente)",
            )
    return total_commission
