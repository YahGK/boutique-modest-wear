from django.db.models import Q
from django.conf import settings

from django.db import models

from django.utils import timezone





class CommissionRule(models.Model):

    class RuleType(models.TextChoices):

        PERCENT = "percent", "Pourcentage"

        FIXED = "fixed", "Montant fixe"



    name = models.CharField(max_length=200)

    description = models.TextField(blank=True)

    rule_type = models.CharField(max_length=10, choices=RuleType.choices,

                                default=RuleType.PERCENT)

    rate_percent = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    fixed_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    category = models.ForeignKey(

        "products.Category", on_delete=models.SET_NULL, null=True, blank=True,

        related_name="commission_rules",

    )

    seller = models.ForeignKey(

        "sellers.SellerProfile", on_delete=models.SET_NULL, null=True, blank=True,

        related_name="commission_rules",

    )

    priority = models.PositiveSmallIntegerField(default=0)

    valid_from = models.DateTimeField(null=True, blank=True)

    valid_to = models.DateTimeField(null=True, blank=True)

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)



    class Meta:

        ordering = ["-priority", "-created_at"]



    def is_valid_now(self):

        now = timezone.now()

        if not self.is_active:

            return False

        if self.valid_from and now < self.valid_from:

            return False

        if self.valid_to and now > self.valid_to:

            return False

        return True



    def __str__(self):

        if self.rule_type == self.RuleType.PERCENT:

            return f"{self.name} ({self.rate_percent}%)"

        return f"{self.name} ({self.fixed_amount}€)"





class Commission(models.Model):

    order = models.ForeignKey(

        "orders.Order", on_delete=models.CASCADE, related_name="commissions"

    )

    suborder = models.ForeignKey(

        "orders.SubOrder", on_delete=models.CASCADE,

        related_name="commissions", null=True, blank=True,

    )

    seller = models.ForeignKey(

        "sellers.SellerProfile", on_delete=models.CASCADE, related_name="commissions",

        null=True, blank=True,

    )

    rule = models.ForeignKey(

        CommissionRule, on_delete=models.SET_NULL, null=True, blank=True,

        related_name="commissions",

    )

    base_amount = models.DecimalField(max_digits=10, decimal_places=2)

    rate_applied = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    fixed_applied = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    amount = models.DecimalField(max_digits=10, decimal_places=2)

    note = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)



    class Meta:

        ordering = ["-created_at"]



    def __str__(self):

        return f"Comm. {self.amount}€ (order {self.order_id})"





class CommissionProof(models.Model):

    class Status(models.TextChoices):

        RECEIVED = "preuve_recue", "Preuve reçue"

        PAID = "payee", "Payée"

        PARTIAL = "partiellement_payee", "Partiellement payée"

        REFUSED = "refusee", "Refusée"



    seller = models.ForeignKey(

        "sellers.SellerProfile",

        on_delete=models.CASCADE,

        related_name="commission_proofs",

    )

    store = models.ForeignKey(

        "stores.SellerStore",

        on_delete=models.SET_NULL,

        null=True,

        blank=True,

        related_name="commission_proofs",

    )

    amount_declared = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    payment_method = models.CharField(max_length=120, blank=True, default="")

    transaction_reference = models.CharField(max_length=180, blank=True, default="")

    note = models.TextField(blank=True, default="")

    proof_file = models.FileField(upload_to="commission_proofs/%Y/%m/", blank=True, null=True)

    status = models.CharField(

        max_length=30,

        choices=Status.choices,

        default=Status.RECEIVED,

        db_index=True,

    )

    rejection_reason = models.TextField(blank=True, default="")

    reviewed_by = models.ForeignKey(

        settings.AUTH_USER_MODEL,

        on_delete=models.SET_NULL,

        null=True,

        blank=True,

        related_name="commission_proofs_reviewed",

    )

    reviewed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)



    class Meta:

        ordering = ["-created_at"]



    def __str__(self):

        return f"Preuve #{self.pk} - {self.seller} - {self.amount_declared}"





class CommissionProofAllocation(models.Model):

    proof = models.ForeignKey(

        CommissionProof,

        on_delete=models.CASCADE,

        related_name="allocations",

    )

    order_item_id = models.IntegerField(null=True, blank=True, db_index=True)

    sub_order_id = models.IntegerField(null=True, blank=True, db_index=True)

    order_number = models.CharField(max_length=80, blank=True, default="")

    product_name = models.CharField(max_length=255, blank=True, default="")

    allocated_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    created_at = models.DateTimeField(auto_now_add=True)



    class Meta:

        ordering = ["id"]


class DailyCommissionStatement(models.Model):
    class Status(models.TextChoices):
        ENVOYE = "envoye", "Envoyé"
        VALIDE = "valide", "Validé"
        PAYE = "paye", "Payé"
        REFUSE = "refuse", "Refusé"

    seller = models.ForeignKey("sellers.SellerProfile", on_delete=models.CASCADE, related_name="daily_statements")
    store = models.ForeignKey("stores.SellerStore", on_delete=models.SET_NULL, null=True, blank=True, related_name="daily_statements")
    date = models.DateField(db_index=True)
    items_count = models.PositiveIntegerField(default=0)
    sales_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    commission_total = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ENVOYE, db_index=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    validated_at = models.DateTimeField(null=True, blank=True)
    validated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="validated_commission_statements")
    paid_at = models.DateTimeField(null=True, blank=True)
    paid_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="paid_commission_statements")
    payment_reference = models.CharField(max_length=180, blank=True, default="")
    refused_at = models.DateTimeField(null=True, blank=True)
    refused_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="refused_commission_statements")
    refusal_reason = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["seller", "date"],
                condition=~Q(status="refuse"),
                name="uniq_active_daily_statement_seller_date",
            )
        ]


class DailyCommissionLine(models.Model):
    class LineType(models.TextChoices):
        VENTE = "vente", "Vente"
        REPORT = "report", "Report"
        AJUSTEMENT = "ajustement", "Ajustement"

    statement = models.ForeignKey(DailyCommissionStatement, on_delete=models.CASCADE, related_name="lines")
    order_item = models.ForeignKey("orders.OrderItem", on_delete=models.SET_NULL, null=True, blank=True, related_name="commission_statement_lines")
    order_item_ref = models.IntegerField(null=True, blank=True, db_index=True)
    order_number = models.CharField(max_length=80, blank=True, default="")
    product_name = models.CharField(max_length=255, blank=True, default="")
    size_name = models.CharField(max_length=60, blank=True, default="")
    color_name = models.CharField(max_length=60, blank=True, default="")
    quantity = models.IntegerField(default=1)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    line_total = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    commission_rate = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    line_type = models.CharField(max_length=20, choices=LineType.choices, default=LineType.VENTE)
    original_date = models.DateField(null=True, blank=True)
    adjusts_line = models.OneToOneField("self", on_delete=models.SET_NULL, null=True, blank=True, related_name="adjustment_line")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]


class CommissionItemClaim(models.Model):
    order_item = models.OneToOneField("orders.OrderItem", on_delete=models.CASCADE, related_name="commission_claim")
    statement = models.ForeignKey(DailyCommissionStatement, on_delete=models.CASCADE, related_name="claims")
    line_type = models.CharField(max_length=20, default="vente")
    created_at = models.DateTimeField(auto_now_add=True)
