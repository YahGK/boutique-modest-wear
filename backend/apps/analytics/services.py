from decimal import Decimal, ROUND_HALF_UP
from django.db.models import Sum, Count
from django.utils import timezone

from apps.orders.models import SubOrder
from .models import FinanceSettings, Expense


# Statuts Order considérés comme "payés" (revenus acquis)
PAID_ORDER_STATUSES = ["paiement_verifie", "en_preparation", "expediee", "livree"]

# Plan prévisionnel (scénario réaliste) — hardcodé depuis le business plan
PLAN_BY_MONTH = [
    {"month": 1,  "orders": 8,  "gmv": 40000,  "contribution": 3200,  "result": -28800},
    {"month": 2,  "orders": 12, "gmv": 60000,  "contribution": 4800,  "result": -7200},
    {"month": 3,  "orders": 18, "gmv": 90000,  "contribution": 7200,  "result": -4800},
    {"month": 4,  "orders": 24, "gmv": 120000, "contribution": 9600,  "result": -2400},
    {"month": 5,  "orders": 30, "gmv": 150000, "contribution": 12000, "result": 0},
    {"month": 6,  "orders": 38, "gmv": 190000, "contribution": 15200, "result": 3200},
    {"month": 7,  "orders": 45, "gmv": 225000, "contribution": 18000, "result": 6000},
    {"month": 8,  "orders": 52, "gmv": 260000, "contribution": 20800, "result": 8800},
    {"month": 9,  "orders": 60, "gmv": 300000, "contribution": 24000, "result": 12000},
    {"month": 10, "orders": 68, "gmv": 340000, "contribution": 27200, "result": 15200},
    {"month": 11, "orders": 75, "gmv": 375000, "contribution": 30000, "result": 18000},
    {"month": 12, "orders": 85, "gmv": 425000, "contribution": 34000, "result": 22000},
]

PLAN_YEAR_TOTAL = {
    "orders": 515,
    "gmv": 2575000,
    "commission": 257500,
    "variable_cost": 51500,
    "fixed_cost": 144000,
    "launch": 20000,
    "result": 42000,
}


def _q(value):
    """Quantize Decimal à 2 décimales."""
    if value is None:
        return Decimal("0.00")
    return Decimal(value).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def compute_monthly_stats(year: int, month: int, settings: FinanceSettings = None):
    """
    Calcule les stats réelles pour un mois donné.
    GMV = somme des line_total des commandes payées.
    Commission = somme des Commission.amount liées.
    """
    if settings is None:
        settings = FinanceSettings.get()

    subs = SubOrder.objects.filter(
        created_at__year=year,
        created_at__month=month,
        order__status__in=PAID_ORDER_STATUSES,
    ).aggregate(
        gmv=Sum("subtotal"),
        commission=Sum("commission_total"),
        count=Count("id"),
    )

    gmv = _q(subs["gmv"])
    commission = _q(subs["commission"])
    orders = subs["count"] or 0

    variable_cost = _q(gmv * settings.variable_cost_rate / Decimal("100"))
    fixed_cost = _q(settings.monthly_fixed_costs)
    result = _q(commission - variable_cost - fixed_cost)

    plan = PLAN_BY_MONTH[month - 1] if 1 <= month <= 12 else None

    return {
        "month": month,
        "year": year,
        "orders": orders,
        "gmv": str(gmv),
        "commission": str(commission),
        "variable_cost": str(variable_cost),
        "fixed_cost": str(fixed_cost),
        "result": str(result),
        "plan": plan,
    }


def compute_year_summary(year: int):
    """Calcule les KPIs annuels + seuil de rentabilité + réserve."""
    settings = FinanceSettings.get()

    subs = SubOrder.objects.filter(
        created_at__year=year,
        order__status__in=PAID_ORDER_STATUSES,
    ).aggregate(
        gmv=Sum("subtotal"),
        commission=Sum("commission_total"),
        count=Count("id"),
    )

    gmv = _q(subs["gmv"])
    commission = _q(subs["commission"])
    orders = subs["count"] or 0

    expenses = _q(
        Expense.objects.filter(spent_at__year=year).aggregate(s=Sum("amount"))["s"]
    )

    variable_cost = _q(gmv * settings.variable_cost_rate / Decimal("100"))
    fixed_cost_year = _q(settings.monthly_fixed_costs * 12)

    result_without_launch = _q(commission - variable_cost - fixed_cost_year - expenses)
    result_with_launch = _q(result_without_launch - settings.initial_launch_cost)

    # Seuil de rentabilité courant
    margin_rate = (settings.commission_rate - settings.variable_cost_rate) / Decimal("100")
    if margin_rate > 0:
        breakeven_gmv = _q(settings.monthly_fixed_costs / margin_rate)
        breakeven_orders = int(
            (breakeven_gmv / settings.average_basket).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        ) if settings.average_basket > 0 else 0
    else:
        breakeven_gmv = Decimal("0.00")
        breakeven_orders = 0

    # Mois en cours
    today = timezone.now().date()
    current_month = compute_monthly_stats(today.year, today.month, settings) if today.year == year else None

    # Réserve restante
    total_expenses = expenses + settings.initial_launch_cost
    reserve_remaining = _q(settings.initial_capital - total_expenses)
    reserve_ok = reserve_remaining >= settings.reserve_target

    return {
        "year": year,
        "currency": settings.currency,
        "orders": orders,
        "gmv": str(gmv),
        "commission": str(commission),
        "variable_cost": str(variable_cost),
        "fixed_cost_year": str(fixed_cost_year),
        "expenses": str(expenses),
        "launch_cost": str(settings.initial_launch_cost),
        "result_without_launch": str(result_without_launch),
        "result_with_launch": str(result_with_launch),
        "breakeven_gmv": str(breakeven_gmv),
        "breakeven_orders": breakeven_orders,
        "current_month": current_month,
        "reserve_remaining": str(reserve_remaining),
        "reserve_target": str(settings.reserve_target),
        "reserve_ok": reserve_ok,
        "target_monthly_orders": settings.target_monthly_orders,
        "plan_year": PLAN_YEAR_TOTAL,
    }