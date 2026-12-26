from rest_framework.fields import SerializerMethodField


class SellerInfoMixin:
    """Adds seller_name / seller_slug / seller_logo / is_platform to Product serializers."""

    _seller_field_names = ("seller_name", "seller_slug", "seller_logo", "is_platform")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for fname in self._seller_field_names:
            if fname not in self.fields:
                f = SerializerMethodField()
                f.bind(field_name=fname, parent=self)
                self.fields[fname] = f

    def _resolve_seller(self, obj):
        seller = getattr(obj, "seller", None)
        if seller is None:
            return None
        from apps.sellers.models import SellerProfile
        if isinstance(seller, SellerProfile):
            return seller
        for f in SellerProfile._meta.fields:
            if f.is_relation and getattr(f.related_model, "__name__", "") == "User":
                return SellerProfile.objects.filter(**{f.name: seller}).first()
        return None

    def _resolve_store(self, seller):
        if not seller:
            return None
        from apps.stores.models import SellerStore
        for f in SellerStore._meta.fields:
            if f.is_relation and getattr(f.related_model, "__name__", "") == "SellerProfile":
                st = SellerStore.objects.filter(**{f.name: seller}).first()
                if st:
                    return st
        slug = (getattr(seller, "commercial_name", "") or "").lower().replace(" ", "-")
        return SellerStore.objects.filter(slug=slug).first() if slug else None

    def get_seller_name(self, obj):
        s = self._resolve_seller(obj)
        if not s:
            return "Boutique officielle Modest Wear"
        return getattr(s, "commercial_name", "") or getattr(s, "manager_name", "") or "Vendeur"

    def get_seller_slug(self, obj):
        s = self._resolve_seller(obj)
        if not s:
            return None
        st = self._resolve_store(s)
        return getattr(st, "slug", None) if st else None

    def get_seller_logo(self, obj):
        s = self._resolve_seller(obj)
        if not s:
            return None
        st = self._resolve_store(s)
        for target in (st, s):
            img = getattr(target, "logo", None) if target else None
            if img:
                try:
                    return img.url
                except Exception:
                    pass
        return None

    def get_is_platform(self, obj):
        return getattr(obj, "seller", None) is None
