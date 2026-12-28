"""Regles de securite strictes pour la messagerie interne.

IMPORTANT :
- Le role vient TOUJOURS de request.user.role (jamais du body).
- Client <-> Client interdit.
- Vendeur <-> Vendeur interdit.
- Admin ne lit JAMAIS les conversations client_vendor.
"""

ADMIN_ROLES = {"admin", "manager", "super_admin"}


def is_admin_like(user):
    if not user or not getattr(user, "is_authenticated", False):
        return False
    return str(getattr(user, "role", "") or "").lower() in ADMIN_ROLES


def is_vendor(user):
    if not user or not getattr(user, "is_authenticated", False):
        return False
    return str(getattr(user, "role", "") or "").lower() == "vendeur"


def is_client(user):
    if not user or not getattr(user, "is_authenticated", False):
        return False
    return str(getattr(user, "role", "") or "").lower() == "client"


def user_can_access_conversation(user, conv):
    """Vrai si user peut voir la conversation, false sinon."""
    from .models import Conversation, ConversationMember
    if not user or not getattr(user, "is_authenticated", False):
        return False
    if conv.kind == Conversation.Kind.CLIENT_VENDOR:
        # admin ne lit JAMAIS client_vendor
        if is_admin_like(user):
            return False
        return ConversationMember.objects.filter(conversation=conv, user=user).exists()
    # client_admin ou vendor_admin : admin autorise, participants autorises
    if is_admin_like(user):
        return True
    return ConversationMember.objects.filter(conversation=conv, user=user).exists()


def user_can_resolve_conversation(user, conv):
    """Seul vendeur sur client_vendor / admin sur conv admin peuvent resoudre."""
    from .models import Conversation
    if not user or not getattr(user, "is_authenticated", False):
        return False
    if conv.kind == Conversation.Kind.CLIENT_VENDOR:
        return is_vendor(user) and user_can_access_conversation(user, conv)
    # conv admin
    return is_admin_like(user)