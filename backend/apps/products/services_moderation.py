"""
Services de modération des produits.
Chaque decision admin cree un ProductModerationHistory + met a jour le Product.

Transitions validees :
  pending / in_review  --approve-->  approved
  pending / in_review  --reject--->  rejected
  pending / in_review  --request-changes-->  pending
  approved / pending   --suspend-->   suspended
"""
from django.db import transaction
from django.utils import timezone

from .models import Product, ProductModerationHistory


def _record_history(product, from_status, to_status, by_user, note=""):
    return ProductModerationHistory.objects.create(
        product=product,
        from_status=from_status,
        to_status=to_status,
        changed_by=by_user,
        note=note or "",
    )


def _refresh_history(product):
    return list(
        ProductModerationHistory.objects.filter(product=product)
        .select_related("changed_by")
        .order_by("-created_at")
    )


@transaction.atomic
def approve_product(product: Product, by_user, note: str = ""):
    """Passe le produit a `approved`. Met approved_at + approved_by."""
    if product.moderation_status == Product.ModerationStatus.APPROVED:
        return product, []
    from_status = product.moderation_status
    product.moderation_status = Product.ModerationStatus.APPROVED
    product.rejection_reason = ""
    product.approved_at = timezone.now()
    product.approved_by = by_user
    product.save(update_fields=[
        "moderation_status", "rejection_reason", "approved_at", "approved_by", "updated_at",
    ] if hasattr(product, "updated_at") else [
        "moderation_status", "rejection_reason", "approved_at", "approved_by",
    ])
    hist = _record_history(product, from_status, product.moderation_status, by_user, note or "Produit approuve.")
    return product, [hist]


@transaction.atomic
def reject_product(product: Product, by_user, reason: str, note: str = ""):
    """Refuse un produit. `reason` obligatoire (rejection_reason)."""
    if not reason or not reason.strip():
        raise ValueError("Le motif de refus est obligatoire.")
    from_status = product.moderation_status
    product.moderation_status = Product.ModerationStatus.REJECTED
    product.rejection_reason = reason.strip()
    product.approved_at = None
    product.approved_by = None
    fields = ["moderation_status", "rejection_reason", "approved_at", "approved_by"]
    if hasattr(product, "updated_at"):
        fields.append("updated_at")
    product.save(update_fields=fields)
    hist = _record_history(
        product, from_status, product.moderation_status, by_user,
        note or reason.strip(),
    )
    return product, [hist]


@transaction.atomic
def request_changes_product(product: Product, by_user, note: str = ""):
    """Renvoie le produit en `pending` avec une note pour le vendeur."""
    if not note or not note.strip():
        raise ValueError("La note pour le vendeur est obligatoire.")
    from_status = product.moderation_status
    product.moderation_status = Product.ModerationStatus.PENDING
    product.rejection_reason = note.strip()
    product.approved_at = None
    product.approved_by = None
    fields = ["moderation_status", "rejection_reason", "approved_at", "approved_by"]
    if hasattr(product, "updated_at"):
        fields.append("updated_at")
    product.save(update_fields=fields)
    hist = _record_history(product, from_status, product.moderation_status, by_user, note.strip())
    return product, [hist]


@transaction.atomic
def suspend_product(product: Product, by_user, reason: str, note: str = ""):
    """Suspend un produit deja publie (motif obligatoire)."""
    if not reason or not reason.strip():
        raise ValueError("Le motif de suspension est obligatoire.")
    from_status = product.moderation_status
    product.moderation_status = Product.ModerationStatus.SUSPENDED
    product.rejection_reason = reason.strip()
    fields = ["moderation_status", "rejection_reason"]
    if hasattr(product, "updated_at"):
        fields.append("updated_at")
    product.save(update_fields=fields)
    hist = _record_history(
        product, from_status, product.moderation_status, by_user,
        note or reason.strip(),
    )
    return product, [hist]