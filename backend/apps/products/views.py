from django.db.models import Q, Count
from django.db.models.functions import Coalesce
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Category, Occasion, Size, Color, Product
from .serializers import (
    CategorySerializer, OccasionSerializer, SizeSerializer, ColorSerializer,
    ProductListSerializer, ProductDetailSerializer,
)


def _filter_by_seller_slug(qs, slug):
    if not slug:
        return qs
    try:
        from apps.stores.models import SellerStore
        from apps.sellers.models import SellerProfile
        st = SellerStore.objects.filter(slug=slug).first()
        sp = None
        if st:
            for f in SellerStore._meta.fields:
                if f.is_relation and getattr(f.related_model, "__name__", "") == "SellerProfile":
                    sp = getattr(st, f.name, None)
                    if sp:
                        break
        if not sp:
            sp = SellerProfile.objects.filter(commercial_name__iexact=slug).first()
        if sp:
            return qs.filter(seller=sp)
        return qs.none()
    except Exception:
        return qs


class CategoryListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = CategorySerializer
    pagination_class = None
    queryset = Category.objects.filter(is_active=True, parent__isnull=True)


class OccasionListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = OccasionSerializer
    pagination_class = None
    queryset = Occasion.objects.all()


class SizeListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = SizeSerializer
    pagination_class = None
    queryset = Size.objects.all()


class ColorListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ColorSerializer
    pagination_class = None
    queryset = Color.objects.all()


class ProductListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ProductListSerializer

    def get_queryset(self):
        qs = Product.objects.filter(
            is_active=True, moderation_status=Product.ModerationStatus.APPROVED
        ).prefetch_related("images", "variants", "categories", "reviews", "seller")
        p = self.request.query_params

        if p.get("genre"):
            qs = qs.filter(genre=p["genre"])
        if p.get("category"):
            qs = qs.filter(categories__slug=p["category"]).distinct()
        if p.get("occasion"):
            qs = qs.filter(occasions__slug=p["occasion"]).distinct()
        if p.get("sleeve"):
            qs = qs.filter(sleeve=p["sleeve"])
        if p.get("seller"):
            v = p["seller"]
            if v.isdigit():
                qs = qs.filter(seller__id=int(v))
            else:
                qs = qs.filter(seller__store__slug=v)
        if p.get("size"):
            v = p["size"]
            q = Q(variants__size__name__iexact=v)
            if v.isdigit():
                q |= Q(variants__size__id=int(v))
            qs = qs.filter(q).distinct()
        if p.get("color"):
            v = p["color"]
            q = Q(variants__color__name__iexact=v)
            if v.isdigit():
                q |= Q(variants__color__id=int(v))
            qs = qs.filter(q).distinct()
        if p.get("price_min") or p.get("price_max"):
            qs = qs.annotate(_eff_price=Coalesce("promo_price", "base_price"))
            try:
                if p.get("price_min"):
                    qs = qs.filter(_eff_price__gte=p["price_min"])
                if p.get("price_max"):
                    qs = qs.filter(_eff_price__lte=p["price_max"])
            except (ValueError, TypeError):
                pass
        if p.get("child_age") and p["child_age"].isdigit():
            age = int(p["child_age"])
            qs = qs.filter(is_child_size=True, child_age_min__lte=age, child_age_max__gte=age)
        q = p.get("search") or p.get("q")
        if q:
            qs = qs.filter(
                Q(name__icontains=q) | Q(description__icontains=q)
                | Q(short_description__icontains=q)
            ).distinct()

        ordering = p.get("ordering")
        if ordering == "price_asc":
            qs = qs.annotate(_sort_price=Coalesce("promo_price", "base_price")).order_by("_sort_price")
        elif ordering == "price_desc":
            qs = qs.annotate(_sort_price=Coalesce("promo_price", "base_price")).order_by("-_sort_price")
        elif ordering in ("newest", "recent"):
            qs = qs.order_by("-created_at")
        elif ordering == "popular":
            qs = qs.annotate(_orders=Count("order_items")).order_by("-_orders", "-created_at")
        else:
            qs = qs.order_by("-is_featured", "-created_at")
        _sl = self.request.query_params.get('seller')
        if _sl:
            qs = _filter_by_seller_slug(qs, _sl)
        return qs


class ProductDetailView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = ProductDetailSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return Product.objects.filter(
            is_active=True, moderation_status=Product.ModerationStatus.APPROVED
        ).prefetch_related("images", "variants", "categories", "occasions", "reviews", "seller")


class SimilarProductsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, slug):
        try:
            product = Product.objects.get(
                slug=slug, is_active=True,
                moderation_status=Product.ModerationStatus.APPROVED,
            )
        except Product.DoesNotExist:
            return Response({"detail": "Produit introuvable."}, status=status.HTTP_404_NOT_FOUND)

        qs = Product.objects.filter(
            is_active=True,
            moderation_status=Product.ModerationStatus.APPROVED,
            genre=product.genre,
        ).exclude(pk=product.pk)
        cat_ids = list(product.categories.values_list("id", flat=True))
        if cat_ids:
            qs = qs.filter(categories__id__in=cat_ids).distinct()
        qs = qs.prefetch_related("images", "variants", "categories", "reviews")[:8]
        return Response(ProductListSerializer(qs, many=True, context={"request": request}).data)
