"""
Permission IsVendeur : reserve aux vendeurs actifs.
Verifie : authentifie + role=vendeur + SellerProfile existant + status=active.
"""
from rest_framework.permissions import BasePermission


class IsVendeur(BasePermission):
    message = "Reserve aux vendeurs actifs."

    def has_permission(self, request, view):
        u = getattr(request, "user", None)
        if not u or not u.is_authenticated:
            return False
        if getattr(u, "role", None) != "vendeur":
            return False
        try:
            profile = u.seller_profile
        except Exception:
            return False
        return getattr(profile, "status", None) == "active"