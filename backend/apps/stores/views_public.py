from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status


def _store_name(store, sp):
    for a in ('name', 'shop_name', 'title'):
        v = getattr(store, a, None)
        if v:
            return v
    return getattr(sp, 'commercial_name', 'Boutique') if sp else 'Boutique'


def _img_url(obj, *fields):
    if not obj:
        return ''
    for f in fields:
        img = getattr(obj, f, None)
        if img:
            try:
                return img.url
            except Exception:
                pass
    return ''


def _get_seller_of_store(store):
    for f in ('seller', 'seller_profile'):
        v = getattr(store, f, None)
        if v is not None:
            return v
    return None


def _products_for_store(store, sp):
    from apps.products.models import Product
    qs = Product.objects.all()
    if any(f.name == 'store' for f in Product._meta.fields):
        qs = qs.filter(store=store)
    elif sp and any(f.name == 'seller' for f in Product._meta.fields):
        qs = qs.filter(seller=sp)
    if any(f.name == 'is_active' for f in Product._meta.fields):
        qs = qs.filter(is_active=True)
    if any(f.name == 'moderation_status' for f in Product._meta.fields):
        qs = qs.filter(moderation_status='approved')
    return qs


def _store_brief(store):
    sp = _get_seller_of_store(store)
    prod_qs = _products_for_store(store, sp)
    return {
        'id': store.id,
        'name': _store_name(store, sp),
        'slug': getattr(store, 'slug', ''),
        'logo': _img_url(store, 'logo') or _img_url(sp, 'logo'),
        'cover': _img_url(store, 'cover', 'cover_image', 'banner') or _img_url(sp, 'cover_image'),
        'city': getattr(store, 'city', '') or getattr(sp, 'city', ''),
        'country': getattr(store, 'country', '') or getattr(sp, 'country', ''),
        'description': getattr(store, 'description', '') or getattr(sp, 'activity_description', ''),
        'seller_name': getattr(sp, 'commercial_name', '') if sp else '',
        'products_count': prod_qs.count(),
    }


def _payment_methods(store=None):
    try:
        from apps.payments.models import PaymentMethod
    except Exception:
        return []
    qs = PaymentMethod.objects.all()
    if any(f.name == 'is_active' for f in PaymentMethod._meta.fields):
        qs = qs.filter(is_active=True)
    if any(f.name == 'is_enabled' for f in PaymentMethod._meta.fields):
        qs = qs.filter(is_enabled=True)
    if store is not None and any(f.name == 'store' for f in PaymentMethod._meta.fields):
        from django.db.models import Q
        qs = qs.filter(Q(store__isnull=True) | Q(store=store))
    out = []
    for pm in qs:
        out.append({
            'id': pm.id,
            'name': getattr(pm, 'name', '') or getattr(pm, 'label', ''),
            'description': getattr(pm, 'description', '') or '',
            'icon': _img_url(pm, 'icon', 'logo'),
            'account_name': getattr(pm, 'account_name', '') or '',
            'account_number': getattr(pm, 'account_number', '') or '',
            'instructions': getattr(pm, 'instructions', '') or '',
        })
    return out


def _product_brief(p):
    img = _img_url(p, 'image')
    if not img:
        for rel in ('images', 'product_images'):
            m = getattr(p, rel, None)
            if m is not None:
                try:
                    first = m.all().first()
                    if first:
                        img = _img_url(first, 'image', 'file')
                        if img:
                            break
                except Exception:
                    pass
    base = float(getattr(p, 'base_price', 0) or 0)
    promo = float(getattr(p, 'promo_price', 0) or 0)
    return {
        'id': p.id,
        'slug': getattr(p, 'slug', ''),
        'name': getattr(p, 'name', ''),
        'image': img,
        'base_price': base,
        'promo_price': promo,
        'effective_price': promo if promo > 0 else base,
    }


class PublicStoreListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        from apps.stores.models import SellerStore
        qs = SellerStore.objects.all()
        if any(f.name == 'is_active' for f in SellerStore._meta.fields):
            qs = qs.filter(is_active=True)
        search = (request.query_params.get('search') or '').strip().lower()
        results = []
        for st in qs:
            sp = _get_seller_of_store(st)
            if sp and hasattr(sp, 'status') and str(getattr(sp, 'status', '')).lower() != 'active':
                continue
            brief = _store_brief(st)
            if search:
                hay = f"{brief['name']} {brief['seller_name']} {brief['city']} {brief['description']}".lower()
                if search not in hay:
                    continue
            results.append(brief)
        results.sort(key=lambda x: (-x['products_count'], x['name'].lower()))
        return Response({'results': results, 'count': len(results)})


class PublicStoreDetailView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, slug):
        from apps.stores.models import SellerStore
        st = SellerStore.objects.filter(slug=slug).first()
        if not st:
            return Response({'detail': 'Boutique introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        sp = _get_seller_of_store(st)
        brief = _store_brief(st)
        prod_qs = _products_for_store(st, sp).order_by('-id')[:80]
        return Response({
            **brief,
            'seller_email': getattr(sp, 'email', '') if sp else '',
            'seller_phone': getattr(sp, 'phone', '') if sp else '',
            'products': [_product_brief(p) for p in prod_qs],
            'payment_methods': _payment_methods(st),
        })

# Aliases pour compatibilite avec urls_public.py existant
StorePublicListView = PublicStoreListView
StorePublicDetailView = PublicStoreDetailView
