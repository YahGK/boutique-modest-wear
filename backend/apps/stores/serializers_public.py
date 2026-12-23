from rest_framework import serializers

from .models import SellerStore


class StorePublicSerializer(serializers.ModelSerializer):
    seller_name = serializers.SerializerMethodField()

    class Meta:
        model = SellerStore
        fields = "__all__"

    def get_seller_name(self, obj):
        seller = getattr(obj, "seller", None)
        return getattr(seller, "commercial_name", "") if seller else ""


class StorePublicDetailSerializer(StorePublicSerializer):
    products = serializers.SerializerMethodField()

    class Meta(StorePublicSerializer.Meta):
        fields = "__all__"

    def get_products(self, obj):
        from apps.products.models import Product

        seller = getattr(obj, "seller", None)
        if not seller:
            return []

        qs = Product.objects.filter(seller=seller, is_active=True)
        try:
            qs = qs.filter(moderation_status="approved")
        except Exception:
            pass

        request = self.context.get("request")

        def _img_url(p):
            try:
                img = p.images.filter(is_main=True).first() or p.images.first()
                if img and getattr(img, "image", None):
                    url = img.image.url
                    if request is not None:
                        return request.build_absolute_uri(url)
                    return url
            except Exception:
                pass
            return None

        def _cats(p):
            out = []
            try:
                for c in p.categories.all()[:2]:
                    out.append({"id": c.id, "name": getattr(c, "name", "")})
            except Exception:
                pass
            return out

        def _theme(p):
            try:
                c = p.categories.first()
                if c and hasattr(c, "theme"):
                    return c.theme
            except Exception:
                pass
            return "femme"

        data = []
        for p in qs.order_by("-created_at")[:60]:
            base_price = getattr(p, "base_price", None)
            promo_price = getattr(p, "promo_price", None)
            effective_price = promo_price if promo_price is not None else base_price
            theme = _theme(p)
            data.append({
                "id": p.id,
                "name": p.name,
                "slug": p.slug,
                "base_price": str(base_price) if base_price is not None else "0",
                "promo_price": str(promo_price) if promo_price is not None else None,
                "effective_price": str(effective_price) if effective_price is not None else "0",
                "main_image": _img_url(p),
                "theme": theme,
                "theme_display": theme.replace("_", " ").title(),
                "genre": getattr(p, "genre", ""),
                "is_featured": bool(getattr(p, "is_featured", False)),
                "categories": _cats(p),
            })
        return data
