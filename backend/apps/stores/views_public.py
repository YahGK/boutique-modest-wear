from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status


def _attach_top_products(top4):
    """Attach top_products (max 4) to each store dict in top4."""
    from apps.stores.models import SellerStore
    for item in top4:
        try:
            _st = SellerStore.objects.filter(pk=item.get('id')).first()
            if not _st:
                item['top_products'] = []
                continue
            _sp = _get_seller_of_store(_st)
            # On reutilise _products_for_store qui gere store OU seller selon le schema
            _qs = _products_for_store(_st, _sp)
            _items = []
            for _p in _qs.order_by('-id')[:4]:
                _img = ''
                _im = getattr(_p, 'image', None)
                if _im:
                    try: _img = _im.url
                    except Exception: pass
                if not _img:
                    for _r in ('images', 'product_images'):
                        _m = getattr(_p, _r, None)
                        if _m is not None:
                            try:
                                _f = _m.all().first()
                                if _f and getattr(_f, 'image', None):
                                    _img = _f.image.url
                                    break
                            except Exception: pass
                _base = float(getattr(_p, 'base_price', 0) or 0)
                _promo = float(getattr(_p, 'promo_price', 0) or 0)
                _desc = getattr(_p, 'description', '') or ''
                _items.append({
                    'id': _p.id,
                    'slug': getattr(_p, 'slug', ''),
                    'name': getattr(_p, 'name', ''),
                    'description': _desc[:240] if _desc else '',
                    'image': _img,
                    'base_price': _base,
                    'effective_price': _promo if _promo > 0 else _base,
                    'seller_name': getattr(_sp, 'commercial_name', '') if _sp else '',
                    'store_slug': _st.slug,
                    'store_name': item.get('name', ''),
                })
            item['top_products'] = _items
        except Exception:
            item['top_products'] = []
    return top4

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


class TopStoresView(APIView):
    """Retourne les 4 meilleures boutiques calculees dynamiquement."""
    permission_classes = [AllowAny]

    def get(self, request):
        from datetime import timedelta
        from django.db.models import Avg
        from django.utils import timezone
        from apps.stores.models import SellerStore
        from apps.products.models import Product
        try:
            from apps.reviews.models import Review
        except Exception:
            Review = None
        try:
            from apps.orders.models import SubOrder
        except Exception:
            SubOrder = None

        qs = SellerStore.objects.all()
        if any(f.name == 'is_active' for f in SellerStore._meta.fields):
            qs = qs.filter(is_active=True)

        scored = []
        for st in qs:
            sp = None
            for fname in ('seller', 'seller_profile'):
                v = getattr(st, fname, None)
                if v is not None:
                    sp = v
                    break
            if not sp:
                continue
            if hasattr(sp, 'status') and str(getattr(sp, 'status', '')).lower() != 'active':
                continue

            # Produits actifs approuves
            pfilters = {'seller': sp}
            if any(f.name == 'is_active' for f in Product._meta.fields):
                pfilters['is_active'] = True
            if any(f.name == 'moderation_status' for f in Product._meta.fields):
                pfilters['moderation_status'] = 'approved'
            products_count = Product.objects.filter(**pfilters).count()

            # Ventes finalisees via SubOrder
            ventes = 0
            recent = 0
            if SubOrder is not None:
                seller_fk = None
                for f in SubOrder._meta.fields:
                    if f.is_relation and getattr(f.related_model, '__name__', '') in ('SellerProfile',):
                        seller_fk = f.name
                        break
                if seller_fk:
                    sub_qs = SubOrder.objects.filter(**{seller_fk: sp})
                    if any(f.name == 'status' for f in SubOrder._meta.fields):
                        sub_qs_done = sub_qs.filter(status__in=['livree', 'expediee', 'paiement_verifie'])
                    else:
                        sub_qs_done = sub_qs
                    ventes = sub_qs_done.count()
                    if any(f.name == 'created_at' for f in SubOrder._meta.fields):
                        recent = sub_qs_done.filter(created_at__gte=timezone.now() - timedelta(days=30)).count()

            # Note moyenne et nombre d'avis
            note = 0.0
            avis = 0
            if Review is not None:
                prod_fk = None
                for f in Review._meta.fields:
                    if f.is_relation and getattr(f.related_model, '__name__', '') == 'Product':
                        prod_fk = f.name
                        break
                if prod_fk:
                    r_qs = Review.objects.filter(**{f'{prod_fk}__seller': sp})
                    if any(f.name == 'is_approved' for f in Review._meta.fields):
                        r_qs = r_qs.filter(is_approved=True)
                    rating_field = None
                    for fn in ('rating', 'note', 'stars'):
                        if any(f.name == fn for f in Review._meta.fields):
                            rating_field = fn
                            break
                    if rating_field:
                        agg = r_qs.aggregate(avg=Avg(rating_field))
                        note = float(agg['avg'] or 0)
                        avis = r_qs.count()

            # Score pondere (evite qu'un vendeur avec juste beaucoup de produits domine)
            score = (
                ventes * 3.0
                + note * (min(avis, 20) ** 0.5) * 5.0
                + min(products_count, 50) * 0.2
                + recent * 2.0
            )

            # Bonus mise en avant manuelle
            if getattr(st, 'is_featured_store', False):
                score += 1000.0

            brief = _store_brief(st)
            brief.update({
                'score': round(score, 2),
                'ventes_count': ventes,
                'note': round(note, 2),
                'avis_count': avis,
                'recent_sales': recent,
                'is_featured_store': getattr(st, 'is_featured_store', False),
            })
            scored.append(brief)

        scored.sort(key=lambda x: (-x['score'], -x['ventes_count'], x['name'].lower()))
        top4 = scored[:4]

        # Ajouter categories principales par boutique
        try:
            from apps.products.models import Category
            for item in top4:
                st = SellerStore.objects.filter(pk=item['id']).first()
                if not st:
                    continue
                sp = _get_seller_of_store(st)
                if not sp:
                    continue
                cat_slugs = []
                pfilters = {'seller': sp}
                if any(f.name == 'is_active' for f in Product._meta.fields):
                    pfilters['is_active'] = True
                if any(f.name == 'moderation_status' for f in Product._meta.fields):
                    pfilters['moderation_status'] = 'approved'
                for prod in Product.objects.filter(**pfilters)[:30]:
                    cat = getattr(prod, 'category', None)
                    if cat and getattr(cat, 'name', ''):
                        nm = cat.name
                        if nm not in cat_slugs:
                            cat_slugs.append(nm)
                    if len(cat_slugs) >= 4:
                        break
                item['categories'] = cat_slugs
        except Exception:
            pass

        _attach_top_products(top4)
        return Response({
            'results': top4,
            'count': len(top4),
            'criteria': {
                'formula': 'ventes*3 + note*sqrt(avis)*5 + produits*0.2 + recent*2 + bonus_featured',
                'window_recent_days': 30,
            },
        })
