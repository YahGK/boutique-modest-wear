from django.conf import settings
from django.db import models
from django.utils import timezone


class FinanceSettings(models.Model):
    """
    Paramètres financiers de la plateforme (singleton).
    Toutes les valeurs par défaut viennent du business plan 12 mois.
    """
    initial_capital = models.DecimalField(
        max_digits=12, decimal_places=2, default=100000,
        help_text="Capital initial (FDJ)",
    )
    average_basket = models.DecimalField(
        max_digits=12, decimal_places=2, default=5000,
        help_text="Panier moyen (FDJ)",
    )
    commission_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=10,
        help_text="Taux de commission plateforme (%)",
    )
    variable_cost_rate = models.DecimalField(
        max_digits=5, decimal_places=2, default=2,
        help_text="Coûts variables (%)",
    )
    monthly_fixed_costs = models.DecimalField(
        max_digits=12, decimal_places=2, default=12000,
        help_text="Charges fixes mensuelles (FDJ)",
    )
    initial_launch_cost = models.DecimalField(
        max_digits=12, decimal_places=2, default=20000,
        help_text="Frais initiaux de lancement (FDJ)",
    )
    reserve_target = models.DecimalField(
        max_digits=12, decimal_places=2, default=30000,
        help_text="Réserve de sécurité cible (FDJ)",
    )
    target_monthly_orders = models.PositiveIntegerField(
        default=85, help_text="Objectif de commandes mensuelles (M12)",
    )
    currency = models.CharField(max_length=3, default="FDJ")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Paramètres financiers"
        verbose_name_plural = "Paramètres financiers"

    @classmethod
    def get(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return "Paramètres financiers"


class Expense(models.Model):
    class Category(models.TextChoices):
        MARKETING = "marketing", "Marketing"
        HOSTING = "hosting", "Hébergement / outils"
        TRANSPORT = "transport", "Transport / logistique"
        FORMALITIES = "formalities", "Formalités / juridique"
        SALARY = "salary", "Salaire / rémunération"
        REFUND = "refund", "Remboursement"
        OTHER = "other", "Autre"

    category = models.CharField(max_length=20, choices=Category.choices)
    label = models.CharField(max_length=200)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    spent_at = models.DateField(default=timezone.localdate)
    note = models.TextField(blank=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="expenses_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-spent_at", "-created_at"]

    def __str__(self):
        return f"{self.get_category_display()} · {self.label} · {self.amount} {self._currency()}"

    def _currency(self):
        try:
            return FinanceSettings.get().currency
        except Exception:
            return "FDJ"