"""API de la messagerie interne.

Regles strictes :
- role lu depuis request.user (jamais du body)
- client<->client et vendeur<->vendeur interdits
- admin ne lit jamais client_vendor
- un user ne voit que ses conversations (ou admin sur conv admin)
- pieces jointes : participants uniquement
"""
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import (
    Conversation, ConversationMember, Message, MessageAttachment,
    MAX_ATTACHMENT_SIZE, ALLOWED_EXT,
)
from .permissions import (
    is_admin_like, is_client, is_vendor,
    user_can_access_conversation, user_can_resolve_conversation,
)


def _err(msg, code=400):
    return Response({"detail": msg}, status=code)


class MyTargetsView(APIView):
    """Liste les cibles possibles selon le role."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        out = {"scope": None, "targets": []}
        if is_admin_like(user):
            out["scope"] = ["clients", "vendors"]
            from django.contrib.auth import get_user_model
            U = get_user_model()
            clients = U.objects.filter(role="client", is_active=True).order_by("email")[:200]
            vendors = U.objects.filter(role="vendeur", is_active=True).order_by("email")[:200]
            out["targets"] = (
                [{"kind": "client_admin", "user_id": u.id, "label": getattr(u, "email", "") or str(u)} for u in clients]
                + [{"kind": "vendor_admin", "user_id": u.id, "label": getattr(u, "email", "") or str(u)} for u in vendors]
            )
            return Response(out)

        if is_client(user):
            out["scope"] = ["vendors", "admin"]
            from apps.stores.models import SellerStore
            stores = SellerStore.objects.filter(is_active=True).order_by("name")[:200] if any(
                f.name == "is_active" for f in SellerStore._meta.fields
            ) else SellerStore.objects.all()[:200]
            out["targets"] = (
                [{"kind": "client_vendor", "store_slug": s.slug, "label": getattr(s, "name", None) or getattr(s, "shop_name", None) or s.slug} for s in stores]
                + [{"kind": "client_admin", "user_id": None, "label": "Administrateur"}]
            )
            return Response(out)

        if is_vendor(user):
            out["scope"] = ["clients", "admin"]
            # vendeur peut ecrire aux clients qui lui ont deja ecrit (conv existantes)
            convs = Conversation.objects.filter(
                kind=Conversation.Kind.CLIENT_VENDOR,
                members__user=user,
            ).distinct()
            seen = set()
            targets = []
            for c in convs:
                for m in c.members.select_related("user").all():
                    if is_client(m.user) and m.user_id not in seen:
                        seen.add(m.user_id)
                        targets.append({
                            "kind": "client_vendor",
                            "user_id": m.user_id,
                            "label": (m.user.get_full_name() if hasattr(m.user, "get_full_name") else "") or getattr(m.user, "email", ""),
                        })
            targets.append({"kind": "vendor_admin", "user_id": None, "label": "Administrateur"})
            out["targets"] = targets
            return Response(out)

        return Response(out)


class ConversationsListView(APIView):
    """Liste / creation de conversations."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        scope = (request.query_params.get("scope") or "").strip().lower()
        filter_ = (request.query_params.get("filter") or "all").strip().lower()
        search = (request.query_params.get("search") or "").strip().lower()

        base = Conversation.objects.all().prefetch_related("members__user").select_related("store", "resolved_by")

        if is_admin_like(user):
            if scope in ("", "clients"):
                qs = base.filter(kind=Conversation.Kind.CLIENT_ADMIN)
            elif scope == "vendors":
                qs = base.filter(kind=Conversation.Kind.VENDOR_ADMIN)
            else:
                return _err("Scope invalide.")
        elif is_client(user):
            qs = base.filter(members__user=user, members__hidden_at__isnull=True)
            if scope in ("", "vendors"):
                qs = qs.filter(kind=Conversation.Kind.CLIENT_VENDOR)
            elif scope == "admin":
                qs = qs.filter(kind=Conversation.Kind.CLIENT_ADMIN)
            else:
                return _err("Scope invalide.")
            qs = qs.distinct()
        elif is_vendor(user):
            qs = base.filter(members__user=user, members__hidden_at__isnull=True)
            if scope in ("", "clients"):
                qs = qs.filter(kind=Conversation.Kind.CLIENT_VENDOR)
            elif scope == "admin":
                qs = qs.filter(kind=Conversation.Kind.VENDOR_ADMIN)
            else:
                return _err("Scope invalide.")
            qs = qs.distinct()
        else:
            return _err("Role non autorise.", 403)

        # Filtres
        if filter_ == "resolved":
            qs = qs.filter(is_resolved=True)
        elif filter_ == "unread":
            # filtre en python apres serialisation
            pass

        if search:
            qs = qs.filter(pair_key__icontains=search)

        # On serialise puis on filtre "unread" en Python (necessite comptage)
        results = []
        for c in qs.order_by("-updated_at", "-id")[:500]:
            # Securite : filtrage strict selon role
            if not user_can_access_conversation(user, c):
                continue
            data = services.serialize_conversation(c, user)
            if filter_ == "unread" and data["unread_count"] <= 0:
                continue
            results.append(data)

        return Response({"results": results, "count": len(results)})

    def post(self, request):
        user = request.user
        data = request.data or {}
        kind = str(data.get("kind") or "").strip().lower()

        # CLIENT
        if is_client(user):
            if kind == "client_vendor":
                slug = str(data.get("store_slug") or "").strip()
                if not slug:
                    return _err("store_slug requis.")
                from apps.stores.models import SellerStore
                store = SellerStore.objects.filter(slug=slug).first()
                if not store:
                    return _err("Boutique introuvable.")
                conv, created = services.get_or_create_cv(user, store)
            elif kind == "client_admin":
                conv, created = services.get_or_create_ca(user)
            else:
                return _err("Type de conversation non autorise pour un client.")

        # VENDEUR
        elif is_vendor(user):
            if kind == "vendor_admin":
                conv, created = services.get_or_create_va(user)
            elif kind == "client_vendor":
                # vendeur ne cree PAS de conv, il repond a une existante
                return _err("Un vendeur repond aux conversations existantes.")
            else:
                return _err("Type de conversation non autorise pour un vendeur.")

        # ADMIN
        elif is_admin_like(user):
            if kind not in ("client_admin", "vendor_admin"):
                return _err("Un admin ne peut creer que des conversations avec clients ou vendeurs.")
            target_id = data.get("target_user_id")
            if not target_id:
                return _err("target_user_id requis.")
            from django.contrib.auth import get_user_model
            U = get_user_model()
            target = U.objects.filter(pk=target_id).first()
            if not target:
                return _err("Utilisateur introuvable.")
            if kind == "client_admin":
                if not is_client(target):
                    return _err("La cible doit etre un client.")
                conv, created = services.get_or_create_ca(target)
            else:
                if not is_vendor(target):
                    return _err("La cible doit etre un vendeur.")
                conv, created = services.get_or_create_va(target)
        else:
            return _err("Role non autorise.", 403)

        # Securite : s'assurer que le createur a acces a la conv creee
        if not user_can_access_conversation(user, conv):
            return _err("Acces refuse.", 403)

        # Admin : ajouter comme member pour suivi unread
        if is_admin_like(user):
            services.ensure_member_hidden_reset(conv, user)

        # Message initial optionnel
        body = (data.get("body") or "").strip()
        if body:
            services.post_message(conv, user, body=body)

        return Response(services.serialize_conversation(conv, user), status=201 if created else 200)


class ConversationDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        conv = get_object_or_404(Conversation, pk=pk)
        if not user_can_access_conversation(request.user, conv):
            return _err("Acces refuse.", 403)
        # Admin : s'assurer d'etre member pour unread tracking
        if is_admin_like(request.user):
            services.ensure_member_hidden_reset(conv, request.user)
        messages = services.visible_messages_qs(conv, request.user)
        return Response({
            "conversation": services.serialize_conversation(conv, request.user),
            "messages": [services.serialize_message(m) for m in messages],
        })

    def delete(self, request, pk):
        conv = get_object_or_404(Conversation, pk=pk)
        if not user_can_access_conversation(request.user, conv):
            return _err("Acces refuse.", 403)
        services.hide_conversation_for_user(conv, request.user)
        return Response(status=204)


class ConversationMessagesView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request, pk):
        conv = get_object_or_404(Conversation, pk=pk)
        if not user_can_access_conversation(request.user, conv):
            return _err("Acces refuse.", 403)

        body = (request.data.get("body") or "").strip()
        f = request.FILES.get("file")

        if f is not None:
            if f.size and f.size > MAX_ATTACHMENT_SIZE:
                return _err("Fichier trop volumineux (max 5 Mo).", 400)
            ext = f.name.rsplit(".", 1)[-1].lower() if "." in f.name else ""
            if ext not in ALLOWED_EXT:
                return _err("Format non autorise (JPG, PNG, PDF uniquement).", 400)
            mime = getattr(f, "content_type", "") or ""

        if not body and not f:
            return _err("Message vide.")

        if is_admin_like(request.user):
            services.ensure_member_hidden_reset(conv, request.user)

        # Reouvrir automatiquement si resolu
        if conv.is_resolved and not is_client(request.user):
            services.reopen_conversation(conv)

        try:
            msg = services.post_message(
                conv, request.user, body=body,
                attachment_file=f, attachment_mime=(getattr(f, "content_type", "") if f else ""),
                attachment_name=(f.name if f else ""),
            )
        except ValueError as e:
            return _err(str(e), 400)

        return Response(services.serialize_message(msg), status=201)


class ConversationReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        conv = get_object_or_404(Conversation, pk=pk)
        if not user_can_access_conversation(request.user, conv):
            return _err("Acces refuse.", 403)
        services.mark_conversation_read(conv, request.user)
        return Response({"ok": True})


class ConversationResolveView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        conv = get_object_or_404(Conversation, pk=pk)
        if not user_can_resolve_conversation(request.user, conv):
            return _err("Acces refuse.", 403)
        services.resolve_conversation(conv, request.user)
        return Response(services.serialize_conversation(conv, request.user))

    def delete(self, request, pk):
        conv = get_object_or_404(Conversation, pk=pk)
        if not user_can_resolve_conversation(request.user, conv):
            return _err("Acces refuse.", 403)
        services.reopen_conversation(conv)
        return Response(services.serialize_conversation(conv, request.user))


class MessageHideView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        msg = get_object_or_404(Message, pk=pk)
        conv = msg.conversation
        if not user_can_access_conversation(request.user, conv):
            return _err("Acces refuse.", 403)
        services.hide_message_for_user(msg, request.user)
        return Response(status=204)


class AttachmentFileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        att = get_object_or_404(MessageAttachment, pk=pk)
        conv = att.message.conversation
        if not user_can_access_conversation(request.user, conv):
            return _err("Acces refuse.", 403)
        try:
            return FileResponse(open(att.file.path, "rb"), as_attachment=False)
        except Exception:
            return _err("Fichier introuvable.", 404)