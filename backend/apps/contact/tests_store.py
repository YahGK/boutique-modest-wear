from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.contact.models import ContactMessage
from apps.sellers.models import SellerProfile
from apps.stores.models import SellerStore


def hasf(m, name):
    return any(f.name == name for f in m._meta.fields)


def fk_to(m, target):
    for f in m._meta.fields:
        if f.is_relation and getattr(f.related_model, "__name__", "") == target:
            return f.name
    return None


def ensure_user(email, role="vendeur"):
    U = get_user_model()
    u = U.objects.filter(email__iexact=email).first()
    if not u:
        u = U(email=email)
        if hasf(U, "username"): u.username = email
        if hasf(U, "role"): u.role = role
        u.is_active = True
        u.set_password("Test123!Test")
        u.save()
    return u


def ensure_seller_store(user, name, slug):
    sf = fk_to(SellerProfile, "User")
    sp = SellerProfile.objects.filter(**{sf: user}).first() if sf else None
    if not sp:
        sp = SellerProfile()
        if sf: setattr(sp, sf, user)
        sp.commercial_name = name
        if hasf(SellerProfile, "status"): sp.status = "active"
        sp.save()
    stf = fk_to(SellerStore, "SellerProfile")
    st = SellerStore.objects.filter(**{stf: sp}).first() if stf else SellerStore.objects.filter(slug=slug).first()
    if not st:
        st = SellerStore()
        if stf: setattr(st, stf, sp)
        if hasf(SellerStore, "slug"): st.slug = slug
        if hasf(SellerStore, "name"): st.name = name
        if hasf(SellerStore, "shop_name"): st.shop_name = name
        if hasf(SellerStore, "is_active"): st.is_active = True
        st.save()
    return sp, st


class StoreContactPermissionTest(TestCase):
    def setUp(self):
        self.c = APIClient()
        self.user_a = ensure_user("seller_a_test@test.local")
        self.user_b = ensure_user("seller_b_test@test.local")
        self.user_client = ensure_user("client_test@test.local", role="client")
        self.sp_a, self.store_a = ensure_seller_store(self.user_a, "Boutique A", "boutique-a")
        self.sp_b, self.store_b = ensure_seller_store(self.user_b, "Boutique B", "boutique-b")

    def _make_msg(self, store, subject="Test"):
        fs = {f.name for f in ContactMessage._meta.fields}
        kw = {"name": "Client", "email": "client@test.local", "message": "Hello"}
        if "subject" in fs: kw["subject"] = subject
        if "store" in fs: kw["store"] = store
        if "status" in fs: kw["status"] = "new"
        return ContactMessage.objects.create(**kw)

    def test_seller_a_sees_only_own_messages(self):
        self._make_msg(self.store_a, "msg-a")
        self._make_msg(self.store_b, "msg-b")
        self.c.force_authenticate(user=self.user_a)
        r = self.c.get("/api/seller/messages/")
        self.assertEqual(r.status_code, 200)
        res = r.json().get("results") or []
        self.assertEqual(len(res), 1)
        self.assertEqual(res[0].get("subject"), "msg-a")

    def test_seller_b_does_not_see_a_messages(self):
        self._make_msg(self.store_a, "msg-a")
        self.c.force_authenticate(user=self.user_b)
        r = self.c.get("/api/seller/messages/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len((r.json().get("results") or [])), 0)

    def test_client_cannot_access_seller_messages(self):
        self.c.force_authenticate(user=self.user_client)
        r = self.c.get("/api/seller/messages/")
        self.assertEqual(r.status_code, 403)

    def test_seller_cannot_mark_other_store_message(self):
        msg_b = self._make_msg(self.store_b, "msg-b")
        self.c.force_authenticate(user=self.user_a)
        r = self.c.patch(f"/api/seller/messages/{msg_b.id}/mark-read/")
        self.assertIn(r.status_code, (403, 404))

    def test_public_can_create_message_for_store(self):
        payload = {
            "store_slug": "boutique-a",
            "name": "Test Client",
            "email": "t@t.local",
            "message": "Bonjour",
            "subject": "Question",
        }
        r = self.c.post("/api/contact/store-messages/", payload, format="json")
        self.assertEqual(r.status_code, 201)
        cm = ContactMessage.objects.filter(store=self.store_a).order_by("-id").first()
        self.assertIsNotNone(cm)