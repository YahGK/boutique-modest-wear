from rest_framework.permissions import BasePermission


class IsAdmin(BasePermission):
    """Réservé aux administrateurs (role=admin ou is_superuser)."""
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_admin


class IsManager(BasePermission):
    """Réservé aux gestionnaires ET admins."""
    def has_permission(self, request, view):
        u = request.user
        return u.is_authenticated and (u.is_admin or u.is_manager)


class IsClient(BasePermission):
    """Réservé aux clients connectés."""
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_client


class IsOwnerOrAdmin(BasePermission):
    """
    Autorise l'admin, ou tout utilisateur propriétaire de l'objet.
    L'objet doit avoir un attribut `user` (ou `owner`) = User, ou être User lui-même.
    """
    def has_object_permission(self, request, view, obj):
        if not request.user.is_authenticated:
            return False
        if request.user.is_admin:
            return True
        if isinstance(obj, request.user.__class__):
            return obj == request.user
        owner = getattr(obj, "user", None) or getattr(obj, "owner", None)
        return owner == request.user


class IsSuperAdmin(BasePermission):
    """Réservé aux super administrateurs (rôle super_admin)."""
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_super_admin