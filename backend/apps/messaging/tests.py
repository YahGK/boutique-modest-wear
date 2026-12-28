from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.messaging.models import (
    Conversation, ConversationMember, Message, MessageAttachment, MessageHidden,
)
from apps.sellers.models import SellerProfile
from apps.stores.models import SellerStore


U = get_user_model()


def hasf(m, name):
    return any(f.name == name for f in m._meta.fields)


def fk_to(m, target):
    for f in m._meta.fields:
        if f.is_relation and getattr(f.related_model, "__name__", "") == target:
            return f.name
    return None


def ensure_user(email, role):
    u = U.objects.filter(email__iexact=email).first()
    if not u:
        u = U(email=email)
        if hasf(U, "username"): u.username = email
        if hasf(U, "role"): u.role = role
        u.is_active = True
        u.set_password("Test123!Test")
        u.save()
    return u


def ensure_store_for_vendor(vendor_user, name, slug):
    sf = fk_to(SellerProfile, "User")
    sp = SellerProfile.objects.filter(**{sf: vendor_user}).first() if sf else None
    if not sp:
        sp = SellerProfile()
        if sf: setattr(sp, sf, vendor_user)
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


class MessagingPermissionsTest(TestCase):
    def setUp(self):
        self.c = APIClient()
        self.client_a = ensure_user("client_a@test.local", "client")
        self.client_b = ensure_user("client_b@test.local", "client")
        self.vendor_a = ensure_user("vendor_a@test.local", "vendeur")
        self.vendor_b = ensure_user("vendor_b@test.local", "vendeur")
        self.admin = ensure_user("admin_test@test.local", "admin")
        self.sp_a, self.store_a = ensure_store_for_vendor(self.vendor_a, "Boutique A", "boutique-a")
        self.sp_b, self.store_b = ensure_store_for_vendor(self.vendor_b, "Boutique B", "boutique-b")

    # --- CLIENT ---

    def test_01_client_creates_client_vendor(self):
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_vendor", "store_slug": "boutique-a", "body": "Bonjour",
        }, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["kind"], "client_vendor")

    def test_02_client_creates_client_admin(self):
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_admin", "body": "Question",
        }, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["kind"], "client_admin")

    def test_03_client_cannot_write_to_client(self):
        # un client ne peut pas creer de conv avec un autre client (kind client_vendor n'accepte qu'un store_slug)
        # Test : essayer kind=client_client inexistant -> refuse
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_client", "target_user_id": self.client_b.id, "body": "Hi",
        }, format="json")
        self.assertEqual(r.status_code, 400)

    def test_04_client_cannot_create_vendor_admin(self):
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "vendor_admin", "body": "Hi",
        }, format="json")
        self.assertEqual(r.status_code, 400)

    # --- VENDEUR ---

    def test_05_vendor_creates_vendor_admin(self):
        self.c.force_authenticate(user=self.vendor_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "vendor_admin", "body": "Question admin",
        }, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["kind"], "vendor_admin")

    def test_06_vendor_cannot_initiate_client_vendor(self):
        self.c.force_authenticate(user=self.vendor_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_vendor", "store_slug": "boutique-a", "body": "Hi",
        }, format="json")
        self.assertEqual(r.status_code, 400)

    def test_07_vendor_cannot_write_to_vendor(self):
        self.c.force_authenticate(user=self.vendor_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "vendor_vendor", "target_user_id": self.vendor_b.id, "body": "Hi",
        }, format="json")
        self.assertEqual(r.status_code, 400)

    # --- ADMIN ---

    def test_08_admin_creates_client_admin_for_client(self):
        self.c.force_authenticate(user=self.admin)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_admin", "target_user_id": self.client_a.id, "body": "Bonjour",
        }, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["kind"], "client_admin")

    def test_09_admin_creates_vendor_admin_for_vendor(self):
        self.c.force_authenticate(user=self.admin)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "vendor_admin", "target_user_id": self.vendor_a.id, "body": "Bonjour",
        }, format="json")
        self.assertEqual(r.status_code, 201)

    def test_10_admin_cannot_create_vendor_admin_with_client_target(self):
        self.c.force_authenticate(user=self.admin)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "vendor_admin", "target_user_id": self.client_a.id, "body": "x",
        }, format="json")
        self.assertEqual(r.status_code, 400)

    # --- SECURITE : ADMIN NE LIT PAS CLIENT_VENDOR ---

    def test_11_admin_cannot_read_client_vendor_conv(self):
        # Client A initie conv avec boutique A
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_vendor", "store_slug": "boutique-a", "body": "Message prive",
        }, format="json")
        conv_id = r.data["id"]

        # Admin tente d'acceder
        self.c.force_authenticate(user=self.admin)
        r2 = self.c.get(f"/api/messages/conversations/{conv_id}/")
        self.assertEqual(r2.status_code, 403)

        # Admin tente de poster dedans
        r3 = self.c.post(f"/api/messages/conversations/{conv_id}/messages/", {"body": "Hack"}, format="json")
        self.assertEqual(r3.status_code, 403)

    # --- ISOLATION : CLIENT/VENDEUR NE VOIT PAS CONV D'AUTRES ---

    def test_12_client_b_cannot_see_client_a_conv(self):
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_vendor", "store_slug": "boutique-a", "body": "Secret A",
        }, format="json")
        conv_id = r.data["id"]

        self.c.force_authenticate(user=self.client_b)
        r2 = self.c.get(f"/api/messages/conversations/{conv_id}/")
        self.assertEqual(r2.status_code, 403)

    def test_13_vendor_b_cannot_see_vendor_a_client_conv(self):
        # Client A ecrit a boutique A (vendor A)
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_vendor", "store_slug": "boutique-a", "body": "Hi A",
        }, format="json")
        conv_id = r.data["id"]

        # Vendor B ne peut pas lire
        self.c.force_authenticate(user=self.vendor_b)
        r2 = self.c.get(f"/api/messages/conversations/{conv_id}/")
        self.assertEqual(r2.status_code, 403)

    # --- SUPPRESSION UNILATERALE ---

    def test_14_hide_conversation_only_for_who_deletes(self):
        # Client A initie conv avec boutique A
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_vendor", "store_slug": "boutique-a", "body": "Hi",
        }, format="json")
        conv_id = r.data["id"]

        # Vendor A repond
        self.c.force_authenticate(user=self.vendor_a)
        r2 = self.c.post(f"/api/messages/conversations/{conv_id}/messages/", {"body": "Reponse"}, format="json")
        self.assertEqual(r2.status_code, 201)

        # Client A supprime (masque) la conv
        self.c.force_authenticate(user=self.client_a)
        r3 = self.c.delete(f"/api/messages/conversations/{conv_id}/")
        self.assertEqual(r3.status_code, 204)

        # Client A ne la voit plus dans la liste
        r4 = self.c.get("/api/messages/conversations/?scope=vendors")
        ids = [c["id"] for c in r4.data["results"]]
        self.assertNotIn(conv_id, ids)

        # Vendor A la voit toujours
        self.c.force_authenticate(user=self.vendor_a)
        r5 = self.c.get("/api/messages/conversations/?scope=clients")
        ids2 = [c["id"] for c in r5.data["results"]]
        self.assertIn(conv_id, ids2)

    # --- MARQUER COMME LU ---

    def test_15_mark_read_resets_unread(self):
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_vendor", "store_slug": "boutique-a", "body": "Hi",
        }, format="json")
        conv_id = r.data["id"]

        # Vendor A repond
        self.c.force_authenticate(user=self.vendor_a)
        self.c.post(f"/api/messages/conversations/{conv_id}/messages/", {"body": "Reponse"}, format="json")

        # Client A a 1 non-lu
        self.c.force_authenticate(user=self.client_a)
        r2 = self.c.get(f"/api/messages/conversations/{conv_id}/")
        self.assertEqual(r2.data["conversation"]["unread_count"], 1)

        # Client A marque comme lu
        self.c.post(f"/api/messages/conversations/{conv_id}/read/")
        r3 = self.c.get(f"/api/messages/conversations/{conv_id}/")
        self.assertEqual(r3.data["conversation"]["unread_count"], 0)

    # --- RESOLVE ---

    def test_16_vendor_can_resolve_client_vendor_admin_cannot(self):
        self.c.force_authenticate(user=self.client_a)
        r = self.c.post("/api/messages/conversations/", {
            "kind": "client_vendor", "store_slug": "boutique-a", "body": "Hi",
        }, format="json")
        conv_id = r.data["id"]

        # Client ne peut pas resoudre
        self.c.force_authenticate(user=self.client_a)
        r2 = self.c.post(f"/api/messages/conversations/{conv_id}/resolve/")
        self.assertEqual(r2.status_code, 403)

        # Admin ne peut pas resoudre (n'a pas acces)
        self.c.force_authenticate(user=self.admin)
        r3 = self.c.post(f"/api/messages/conversations/{conv_id}/resolve/")
        self.assertEqual(r3.status_code, 403)

        # Vendor A peut resoudre
        self.c.force_authenticate(user=self.vendor_a)
        r4 = self.c.post(f"/api/messages/conversations/{conv_id}/resolve/")
        self.assertEqual(r4.status_code, 200)
        self.assertTrue(r4.data["is_resolved"])