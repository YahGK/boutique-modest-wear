from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import ContactMessage


def _get_seller_store(user):
    if not user or not getattr(user, "is_authenticated", False):
        return None
    from apps.sellers.models import SellerProfile
    from apps.stores.models import SellerStore
    for f in SellerProfile._meta.fields:
        if f.is_relation and getattr(f.related_model, "__name__", "") == "User":
            sp = SellerProfile.objects.filter(**{f.name: user}).first()
            if not sp: continue
            for f2 in SellerStore._meta.fields:
                if f2.is_relation and getattr(f2.related_model, "__name__", "") == "SellerProfile":
                    st = SellerStore.objects.filter(**{f2.name: sp}).first()
                    if st: return st
    return None


class StoreContactMessageCreateView(APIView):
    permission_classes = [AllowAny]
    def post(self, request):
        from apps.stores.models import SellerStore
        d = request.data
        slug = (d.get("store_slug") or "").strip()
        store = SellerStore.objects.filter(slug=slug).first() if slug else None
        if slug and not store:
            return Response({"detail": "Boutique introuvable."}, status=status.HTTP_400_BAD_REQUEST)
        name = (d.get("name") or "").strip()
        email = (d.get("email") or "").strip()
        subject = (d.get("subject") or "").strip() or "Message depuis la boutique"
        message = (d.get("message") or "").strip()
        phone = (d.get("phone") or "").strip()
        if not name or not email or not message:
            return Response({"detail": "Nom, email et message sont requis."}, status=status.HTTP_400_BAD_REQUEST)
        fs = {f.name for f in ContactMessage._meta.fields}
        kw = {"name": name, "email": email, "message": message}
        if "subject" in fs: kw["subject"] = subject
        if "phone" in fs and phone: kw["phone"] = phone
        if "store" in fs and store: kw["store"] = store
        if "status" in fs:
            try: kw["status"] = "new"
            except: pass
        if "is_read" in fs: kw["is_read"] = False
        if "handled" in fs: kw["handled"] = False
        try:
            cm = ContactMessage.objects.create(**kw)
        except Exception as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"id": cm.id, "detail": "Message envoye."}, status=status.HTTP_201_CREATED)


class SellerMessageListView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        store = _get_seller_store(request.user)
        if not store:
            return Response({"detail": "Boutique introuvable."}, status=status.HTTP_403_FORBIDDEN)
        qs = ContactMessage.objects.filter(store=store).order_by("-created_at")
        results = [{
            "id": m.id,
            "name": getattr(m, "name", ""),
            "email": getattr(m, "email", ""),
            "phone": getattr(m, "phone", ""),
            "subject": getattr(m, "subject", ""),
            "message": getattr(m, "message", ""),
            "is_read": bool(getattr(m, "is_read", False)),
            "status": getattr(m, "status", ""),
            "reply": getattr(m, "reply_body", "") or "",
            "created_at": m.created_at.isoformat() if getattr(m, "created_at", None) else None,
        } for m in qs[:100]]
        return Response({"results": results, "count": len(results)})


class SellerMessageMarkReadView(APIView):
    permission_classes = [IsAuthenticated]
    def patch(self, request, pk):
        store = _get_seller_store(request.user)
        if not store:
            return Response({"detail": "Boutique introuvable."}, status=status.HTTP_403_FORBIDDEN)
        cm = ContactMessage.objects.filter(pk=pk, store=store).first()
        if not cm:
            return Response({"detail": "Message introuvable."}, status=status.HTTP_404_NOT_FOUND)
        fs = {f.name for f in ContactMessage._meta.fields}
        if "is_read" in fs:
            cm.is_read = True
            cm.save(update_fields=["is_read"])
        return Response({"ok": True})