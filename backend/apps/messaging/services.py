"""Logique metier de la messagerie interne."""
from django.db import transaction
from django.utils import timezone

from .models import (
    Conversation, ConversationMember, Message, MessageAttachment, MessageHidden,
)
from .permissions import is_admin_like, is_client, is_vendor


# --- Helpers ---

def get_seller_user_from_store(store):
    if not store:
        return None
    sp = getattr(store, "seller", None)
    if sp is None:
        for f in store._meta.fields:
            if f.is_relation and getattr(f.related_model, "__name__", "") == "SellerProfile":
                sp = getattr(store, f.name, None)
                break
    if sp is None:
        return None
    u = getattr(sp, "user", None)
    if u is not None:
        return u
    for f in sp._meta.fields:
        if f.is_relation and getattr(f.related_model, "__name__", "") == "User":
            return getattr(sp, f.name, None)
    return None


def ensure_member(conv, user):
    m, _ = ConversationMember.objects.get_or_create(conversation=conv, user=user)
    return m


def ensure_member_hidden_reset(conv, user):
    m = ensure_member(conv, user)
    if m.hidden_at is not None:
        m.hidden_at = None
        m.save(update_fields=["hidden_at"])
    return m


def get_or_create_cv(client_user, store):
    pair_key = f"cv:{client_user.id}:{store.id}"
    conv, created = Conversation.objects.get_or_create(
        pair_key=pair_key,
        defaults={
            "kind": Conversation.Kind.CLIENT_VENDOR,
            "store": store,
        },
    )
    ensure_member(conv, client_user)
    vendor_user = get_seller_user_from_store(store)
    if vendor_user:
        ensure_member(conv, vendor_user)
    return conv, created


def get_or_create_ca(client_user):
    pair_key = f"ca:{client_user.id}"
    conv, created = Conversation.objects.get_or_create(
        pair_key=pair_key,
        defaults={"kind": Conversation.Kind.CLIENT_ADMIN},
    )
    ensure_member(conv, client_user)
    return conv, created


def get_or_create_va(vendor_user):
    pair_key = f"va:{vendor_user.id}"
    conv, created = Conversation.objects.get_or_create(
        pair_key=pair_key,
        defaults={"kind": Conversation.Kind.VENDOR_ADMIN},
    )
    ensure_member(conv, vendor_user)
    return conv, created


# --- Envoi / lecture ---

@transaction.atomic
def post_message(conv, sender, body="", attachment_file=None, attachment_mime="", attachment_name=""):
    from .models import validate_attachment_file
    body = (body or "").strip()
    if not body and not attachment_file:
        raise ValueError("Message vide.")
    msg = Message.objects.create(conversation=conv, sender=sender, body=body)
    if attachment_file is not None:
        validate_attachment_file(attachment_file)
        att = MessageAttachment(
            message=msg,
            mime=(attachment_mime or "")[:80],
            size=getattr(attachment_file, "size", 0) or 0,
            original_name=(attachment_name or getattr(attachment_file, "name", "") or "")[:255],
        )
        att.file.save(attachment_file.name, attachment_file, save=False)
        att.save()
    # Mettre a jour last_read_at de l'expediteur
    m, _ = ConversationMember.objects.get_or_create(conversation=conv, user=sender)
    m.last_read_at = msg.created_at
    if m.hidden_at is not None:
        m.hidden_at = None
    m.save(update_fields=["last_read_at", "hidden_at"])
    conv.touch()
    return msg


def mark_conversation_read(conv, user):
    m = ensure_member_hidden_reset(conv, user)
    m.last_read_at = timezone.now()
    m.save(update_fields=["last_read_at", "hidden_at"])


def resolve_conversation(conv, user):
    conv.is_resolved = True
    conv.resolved_at = timezone.now()
    conv.resolved_by = user
    conv.save(update_fields=["is_resolved", "resolved_at", "resolved_by"])


def reopen_conversation(conv):
    conv.is_resolved = False
    conv.resolved_at = None
    conv.resolved_by = None
    conv.save(update_fields=["is_resolved", "resolved_at", "resolved_by"])


def hide_conversation_for_user(conv, user):
    m = ensure_member(conv, user)
    m.hidden_at = timezone.now()
    m.save(update_fields=["hidden_at"])


def hide_message_for_user(message, user):
    MessageHidden.objects.get_or_create(message=message, user=user)


# --- Query helpers ---

def visible_messages_qs(conv, user):
    hidden_ids = list(
        MessageHidden.objects.filter(user=user, message__conversation=conv)
        .values_list("message_id", flat=True)
    )
    qs = Message.objects.filter(conversation=conv).select_related("sender").prefetch_related("attachments")
    if hidden_ids:
        qs = qs.exclude(id__in=hidden_ids)
    return qs.order_by("created_at", "id")


def unread_count_for(conv, user):
    last_read = (
        ConversationMember.objects.filter(conversation=conv, user=user)
        .values_list("last_read_at", flat=True).first()
    )
    qs = Message.objects.filter(conversation=conv).exclude(sender=user)
    if last_read is not None:
        qs = qs.filter(created_at__gt=last_read)
    return qs.count()


def last_visible_message(conv, user):
    return visible_messages_qs(conv, user).order_by("-created_at", "-id").first()


def other_participant_info(conv, user):
    """Retourne un dict decrivant l'interlocuteur principal."""
    from django.contrib.auth import get_user_model
    U = get_user_model()

    def _user_summary(u, is_admin_placeholder=False, store=None):
        if is_admin_placeholder:
            return {"id": None, "name": "Administrateur", "email": "", "role": "admin", "logo": None, "store_slug": None}
        if u is None:
            return None
        name = (u.get_full_name() if hasattr(u, "get_full_name") else "") or getattr(u, "email", "") or ""
        logo = None
        role = getattr(u, "role", "")
        store_slug = None
        if role == "vendeur":
            from apps.sellers.models import SellerProfile
            from apps.stores.models import SellerStore
            sp = None
            for f in SellerProfile._meta.fields:
                if f.is_relation and getattr(f.related_model, "__name__", "") == "User":
                    sp = SellerProfile.objects.filter(**{f.name: u}).first()
                    break
            if sp:
                for f in SellerStore._meta.fields:
                    if f.is_relation and getattr(f.related_model, "__name__", "") == "SellerProfile":
                        st = SellerStore.objects.filter(**{f.name: sp}).first()
                        if st:
                            store_slug = st.slug
                            if getattr(st, "logo", None):
                                try:
                                    logo = st.logo.url
                                except Exception:
                                    pass
                            break
        return {
            "id": u.id, "name": name, "email": getattr(u, "email", ""),
            "role": role, "logo": logo, "store_slug": store_slug,
        }

    if conv.kind == Conversation.Kind.CLIENT_ADMIN:
        if is_admin_like(user):
            # l'autre = le client
            m = conv.members.exclude(user=user).select_related("user").first()
            if m and is_client(m.user):
                return _user_summary(m.user)
            # fallback : chercher un member role=client
            for m in conv.members.select_related("user").all():
                if is_client(m.user):
                    return _user_summary(m.user)
        else:
            return _user_summary(None, is_admin_placeholder=True)

    if conv.kind == Conversation.Kind.VENDOR_ADMIN:
        if is_admin_like(user):
            for m in conv.members.select_related("user").all():
                if is_vendor(m.user):
                    return _user_summary(m.user)
        else:
            return _user_summary(None, is_admin_placeholder=True)

    if conv.kind == Conversation.Kind.CLIENT_VENDOR:
        # l'autre = celui qui n'est pas user
        for m in conv.members.select_related("user").all():
            if m.user_id != user.id:
                return _user_summary(m.user)
    return None


def serialize_message(msg):
    atts = []
    for a in msg.attachments.all():
        atts.append({
            "id": a.id,
            "mime": a.mime,
            "size": a.size,
            "original_name": a.original_name,
            "url": f"/api/messages/attachments/{a.id}/file/",
        })
    return {
        "id": msg.id,
        "sender_id": msg.sender_id,
        "sender_name": (
            (msg.sender.get_full_name() if hasattr(msg.sender, "get_full_name") else "") or getattr(msg.sender, "email", "")
        ) if msg.sender else "",
        "sender_role": str(getattr(msg.sender, "role", "") or "") if msg.sender else "",
        "body": msg.body,
        "created_at": msg.created_at.isoformat() if msg.created_at else None,
        "attachments": atts,
    }


def serialize_conversation(conv, user, with_last_message=True):
    store = None
    if conv.store_id:
        s = conv.store
        logo = None
        if getattr(s, "logo", None):
            try:
                logo = s.logo.url
            except Exception:
                logo = None
        store = {
            "id": s.id,
            "name": getattr(s, "name", None) or getattr(s, "shop_name", None) or "",
            "slug": getattr(s, "slug", ""),
            "logo": logo,
        }
    other = other_participant_info(conv, user)
    data = {
        "id": conv.id,
        "kind": conv.kind,
        "is_resolved": conv.is_resolved,
        "resolved_at": conv.resolved_at.isoformat() if conv.resolved_at else None,
        "resolved_by": (getattr(conv.resolved_by, "email", "") if conv.resolved_by else ""),
        "store": store,
        "other_participant": other,
        "unread_count": unread_count_for(conv, user),
        "created_at": conv.created_at.isoformat() if conv.created_at else None,
        "updated_at": conv.updated_at.isoformat() if conv.updated_at else None,
    }
    if with_last_message:
        lm = last_visible_message(conv, user)
        data["last_message"] = serialize_message(lm) if lm else None
    return data