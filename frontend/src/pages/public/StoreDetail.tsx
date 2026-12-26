import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'

type Product = {
  id: number
  slug: string
  name: string
  main_image?: string
  image?: string
  base_price?: number | string
  promo_price?: number | string | null
  effective_price?: number | string
  category_name?: string
  seller_name?: string
  seller_slug?: string
  seller_logo?: string
  theme?: string
  is_platform?: boolean
  is_featured?: boolean
  stock?: number
  in_stock?: boolean
  rating?: number | string | null
  reviews_count?: number | null
}

type PaymentMethod = {
  id: number
  name: string
  description?: string
  icon?: string
  account_name?: string
  account_number?: string
  instructions?: string
}

type StoreInfo = {
  id: number
  name: string
  slug: string
  logo?: string
  cover?: string
  city?: string
  country?: string
  description?: string
  seller_name?: string
  seller_email?: string
  seller_phone?: string
  products_count?: number
  verified?: boolean
  rating?: number | string | null
  reviews_count?: number | null
  payment_methods?: PaymentMethod[]
}

type Category = {
  id: number
  name: string
  slug: string
}

const fmtFDJ = (v: number | string | null | undefined) => {
  const n = Number(v ?? 0)
  return `${Math.round(n).toLocaleString('fr-FR')} FDJ`
}

const productImage = (p: Product) => p.main_image || p.image || ''
const productPrice = (p: Product) =>
  Number(p.effective_price ?? p.promo_price ?? p.base_price ?? 0)
const productInStock = (p: Product) =>
  p.in_stock !== false && (p.stock === undefined || p.stock === null || Number(p.stock) > 0)

const ORDERS = [
  { value: '-created_at', label: 'Nouveautés' },
  { value: 'effective_price', label: 'Prix croissant' },
  { value: '-effective_price', label: 'Prix décroissant' },
  { value: '', label: 'Pertinence' },
]

function HeartIcon({ filled }: { filled: boolean }) {
  return filled ? (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
      <path d="M12 21s-7.5-4.7-9.5-9.2C1 8.2 3.3 4.5 7 4.5c2 0 3.7 1.1 5 2.9 1.3-1.8 3-2.9 5-2.9 3.7 0 6 3.7 4.5 7.3C19.5 16.3 12 21 12 21z" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 20.5s-7-4.4-8.9-8.6C1.7 8.5 3.8 5.2 7.2 5.2c1.9 0 3.5 1.1 4.8 2.9 1.3-1.8 2.9-2.9 4.8-2.9 3.4 0 5.5 3.3 4.1 6.7-1.9 4.2-8.9 8.6-8.9 8.6z" />
    </svg>
  )
}

interface StoreProductCardProps {
  product: Product
  wished: boolean
  onToggleWishlist: (p: Product) => void
  onAddToCart: (p: Product) => void
  busy: boolean
  storeName?: string
}

function StoreProductCard({
  product,
  wished,
  onToggleWishlist,
  onAddToCart,
  busy,
  storeName,
}: StoreProductCardProps) {
  const img = productImage(product)
  const price = productPrice(product)
  const inStock = productInStock(product)
  const rating = product.rating != null ? Number(product.rating) : null
  const variantLabel = product.category_name || storeName || product.seller_name || ''

  return (
    <div className="group">
      <div className="relative aspect-[3/4] bg-[#f2ece2] overflow-hidden rounded">
        <Link to={`/produit/${product.slug}`} className="block w-full h-full">
          {img ? (
            <img
              src={img}
              alt={product.name}
              className="w-full h-full object-cover transition duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[10px] text-[#8b8378]">
              Pas d’image
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            onToggleWishlist(product)
          }}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shadow-sm hover:scale-105 transition"
          aria-label="Ajouter aux favoris"
        >
          <span className={wished ? 'text-[#9a752f]' : 'text-[#1c1c1c]'}>
            <HeartIcon filled={wished} />
          </span>
        </button>

        <div className="absolute inset-x-2 bottom-2 opacity-0 group-hover:opacity-100 transition">
          <button
            type="button"
            disabled={busy || !inStock}
            onClick={(e) => {
              e.preventDefault()
              onAddToCart(product)
            }}
            className="w-full h-8 bg-[#1c1c1c] text-white text-[10px] font-bold uppercase tracking-[.14em] hover:bg-[#2f2f2f] disabled:opacity-50 transition"
          >
            {busy ? 'Ajout…' : inStock ? 'Ajouter au panier' : 'Rupture'}
          </button>
        </div>
      </div>

      <Link to={`/produit/${product.slug}`} className="block mt-2.5">
        <div className="text-[12px] font-medium text-[#1c1c1c] leading-snug line-clamp-1">
          {product.name}
        </div>
        {variantLabel && (
          <div className="text-[10px] text-[#8b8378] uppercase tracking-[.1em] mt-0.5 line-clamp-1">
            {variantLabel}
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2 mt-1.5">
          <span className="text-[13px] font-bold text-[#1c1c1c]">{fmtFDJ(price)}</span>
          {rating !== null && (
            <span className="text-[10px] text-[#8b8378] inline-flex items-center gap-0.5">
              <span className="text-[#9a752f]">★</span> {rating.toFixed(1)}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 mt-0.5">
          {product.seller_name && (
            <span className="text-[10px] text-[#8b8378] truncate">{product.seller_name}</span>
          )}
          <span
            className={`text-[10px] font-semibold ${
              inStock ? 'text-[#1f6b43]' : 'text-[#a33a3a]'
            }`}
          >
            {inStock ? 'En stock' : 'Rupture'}
          </span>
        </div>
      </Link>
    </div>
  )
}

export function StoreDetail() {
  const { slug: rawSlug } = useParams()
  const slug = rawSlug || ''
  const qc = useQueryClient()
  const collectionRef = useRef<HTMLElement | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [ordering, setOrdering] = useState('-created_at')
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [page, setPage] = useState(1)

  const [infoOpen, setInfoOpen] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => clearTimeout(t)
  }, [searchInput])

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg })
    window.setTimeout(() => setToast(null), 2500)
  }

  const storeQ = useQuery<StoreInfo>({
    queryKey: ['public-store', slug],
    queryFn: async () => (await api.get(`/stores/${slug}/`)).data,
    enabled: !!slug,
  })

  const baseProductsQ = useQuery({
    queryKey: ['store-base-products', slug],
    queryFn: async () => {
      const res = await api.get('/products/', {
        params: { seller: slug, ordering: '-created_at', page: 1 },
      })
      return res.data
    },
    enabled: !!slug,
  })

  const collectionQ = useQuery({
    queryKey: [
      'store-collection',
      slug,
      search,
      category,
      ordering,
      priceMin,
      priceMax,
      inStockOnly,
      page,
    ],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        seller: slug,
        ordering: ordering || '-created_at',
        page,
      }
      if (search) params.search = search
      if (category) params.category = category
      if (priceMin) params.price_min = priceMin
      if (priceMax) params.price_max = priceMax
      const res = await api.get('/products/', { params })
      return res.data
    },
    enabled: !!slug,
  })

  const categoriesQ = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get('/products/categories/')).data,
    staleTime: 5 * 60 * 1000,
  })

  const cartQ = useQuery({
    queryKey: ['cart'],
    queryFn: async () => (await api.get('/cart/')).data,
    staleTime: 30 * 1000,
  })
  void cartQ

  const wishlistQ = useQuery({
    queryKey: ['wishlist'],
    queryFn: async () => (await api.get('/wishlist/')).data,
    staleTime: 30 * 1000,
  })

  const store = storeQ.data
  const baseProducts: Product[] = baseProductsQ.data?.results ?? []
  const collectionProducts: Product[] = useMemo(() => {
    const list = collectionQ.data?.results ?? []
    if (!inStockOnly) return list
    return list.filter((p: Product) => productInStock(p))
  }, [collectionQ.data, inStockOnly])
  const collectionTotal: number = collectionQ.data?.count ?? 0
  const perPage = 15
  const totalPages = Math.max(1, Math.ceil(collectionTotal / perPage))

  const categories: Category[] = useMemo(() => {
    const raw = categoriesQ.data
    const arr = Array.isArray(raw) ? raw : raw?.results || []
    return arr.map((c: any) => ({ id: c.id, name: c.name, slug: c.slug }))
  }, [categoriesQ.data])

  const newArrivals = useMemo(() => baseProducts.slice(0, 10), [baseProducts])
  const bestSellers = useMemo(() => {
    const featured = baseProducts.filter((p) => p.is_featured)
    if (featured.length > 0) return featured.slice(0, 5)
    return baseProducts.slice(5, 10)
  }, [baseProducts])

  const wishlistIds = useMemo(() => {
    const raw = wishlistQ.data
    const arr = Array.isArray(raw) ? raw : raw?.results || []
    const s = new Set<string>()
    for (const w of arr) {
      const ps = w?.product?.slug || w?.product_slug
      if (ps) s.add(String(ps))
      else if (w?.product?.id) s.add(`id:${w.product.id}`)
    }
    return s
  }, [wishlistQ.data])

  const isWished = (p: Product) =>
    wishlistIds.has(p.slug) || wishlistIds.has(`id:${p.id}`)

  const toggleWishlist = async (p: Product) => {
    try {
      if (isWished(p)) {
        await api.delete(`/wishlist/${p.slug}/`)
      } else {
        await api.post('/wishlist/', { product_slug: p.slug })
      }
      await qc.invalidateQueries({ queryKey: ['wishlist'] })
    } catch (e: any) {
      showToast('err', e?.response?.data?.detail || 'Favoris indisponible.')
    }
  }

  const addToCart = async (p: Product) => {
    setBusyId(p.id)
    try {
      const { data } = await api.get(`/products/${p.slug}/`)
      const variants = (data?.variants || []).filter((v: any) => v.is_active !== false)
      const inStockV = variants.filter((v: any) => Number(v.stock || 0) > 0)
      const chosen = inStockV[0] || variants[0]
      if (!chosen) throw new Error('Produit indisponible.')
      await api.post('/cart/items/', {
        product_slug: p.slug,
        variant_id: chosen.id,
        quantity: 1,
        measurements: { mode: 'standard' },
      })
      qc.invalidateQueries({
        predicate: (query) =>
          Array.isArray(query.queryKey) &&
          typeof query.queryKey[0] === 'string' &&
          query.queryKey[0].toLowerCase().startsWith('cart'),
      })
      showToast('ok', 'Ajouté au panier')
    } catch (e: any) {
      showToast('err', e?.response?.data?.detail || e?.message || 'Impossible d’ajouter au panier.')
    } finally {
      setBusyId(null)
    }
  }

  const scrollToCollection = () => {
    collectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const applyCategory = (slugCat: string) => {
    setCategory(slugCat)
    setPage(1)
    scrollToCollection()
  }

  const resetFilters = () => {
    setSearchInput('')
    setSearch('')
    setCategory('')
    setOrdering('-created_at')
    setPriceMin('')
    setPriceMax('')
    setInStockOnly(false)
    setPage(1)
  }

  if (storeQ.isLoading) {
    return (
      <main className="bg-[#faf7f2] min-h-[60vh] py-20 text-center text-[13px] text-[#6b6359]">
        Chargement de la boutique…
      </main>
    )
  }

  if (storeQ.isError || !store) {
    return (
      <main className="bg-[#faf7f2] min-h-[60vh] py-20 text-center px-4">
        <div className="max-w-md mx-auto">
          <h1 className="font-display text-[24px] text-[#1c1c1c] mb-2">Boutique introuvable</h1>
          <p className="text-[13px] text-[#6b6359] mb-6">
            Cette boutique n’existe pas ou n’est plus active.
          </p>
          <Link
            to="/boutiques"
            className="inline-flex h-11 px-6 items-center bg-[#1c1c1c] text-white text-[12px] font-bold uppercase tracking-[.14em]"
          >
            Retour aux boutiques
          </Link>
        </div>
      </main>
    )
  }

  const shortDesc = (store.description || '').split('\n')[0]?.trim() || ''
  const storeProductsCount = store.products_count ?? baseProducts.length
  const rating = store.rating != null ? Number(store.rating) : null
  const reviewsCount = store.reviews_count ?? null
  const verified = !!store.verified
  const paymentMethods: PaymentMethod[] = store.payment_methods || []

  const catCards: Array<{ key: string; name: string; slug: string; image: string }> = []
  const findCategoryImage = (slugCat: string) => {
    const found = baseProducts.find(
      (p) => (p.category_name || '').toLowerCase() === slugCat.replace(/-/g, ' ').toLowerCase()
    )
    return found ? productImage(found) : ''
  }
  catCards.push({
    key: '__new__',
    name: 'Nouveautés',
    slug: '',
    image: baseProducts[0] ? productImage(baseProducts[0]) : store.cover || '',
  })
  for (const c of categories.slice(0, 5)) {
    catCards.push({
      key: String(c.id),
      name: c.name,
      slug: c.slug,
      image: findCategoryImage(c.slug) || (baseProducts[0] ? productImage(baseProducts[0]) : ''),
    })
  }

  return (
    <main className="bg-[#faf7f2] min-h-screen pb-16 overflow-x-hidden">
      {store.cover && (
        <div className="w-full h-[120px] sm:h-[160px] overflow-hidden bg-[#efe8db]">
          <img src={store.cover} alt={store.name} className="w-full h-full object-cover" />
        </div>
      )}

      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 -mt-10 relative z-10">
        <div className="bg-white border border-[#ece5d9] rounded-lg shadow-[0_4px_18px_rgba(0,0,0,0.04)] p-5 sm:p-6 flex flex-col sm:flex-row gap-5 items-start">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border border-[#e8dfd0] bg-[#f7f2e8] flex items-center justify-center shrink-0 -mt-12 sm:-mt-14 ring-4 ring-[#faf7f2]">
            {store.logo ? (
              <img src={store.logo} alt={store.name} className="w-full h-full object-cover" />
            ) : (
              <span className="font-display text-[22px] text-[#9a752f]">
                {(store.seller_name || store.name || 'B').slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-[10px] uppercase tracking-[.22em] text-[#9a752f] mb-1 font-semibold">
              Boutique officielle
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[24px] sm:text-[30px] text-[#1c1c1c] leading-tight">
                {store.name}
              </h1>
              {verified && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f1e5c9] text-[10px] font-bold uppercase tracking-[.1em] text-[#7a5c1c]">
                  ✓ Vérifié
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[12px] text-[#6b6359]">
              {store.seller_name && <span>{store.seller_name}</span>}
              {(store.city || store.country) && (
                <span>{[store.city, store.country].filter(Boolean).join(', ')}</span>
              )}
            </div>

            {shortDesc && (
              <p className="text-[13px] text-[#3f3831] mt-3 max-w-2xl leading-relaxed line-clamp-2">
                {shortDesc}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-3 text-[12px] text-[#3f3831]">
              {rating !== null && (
                <span className="inline-flex items-center gap-1">
                  <span className="text-[#9a752f]">★</span>
                  <span className="font-semibold">{rating.toFixed(1)}</span>
                  {reviewsCount !== null && (
                    <span className="text-[#8b8378]">({reviewsCount} avis)</span>
                  )}
                </span>
              )}
              <span>
                <strong className="text-[#1c1c1c]">{storeProductsCount}</strong>{' '}
                <span className="text-[#6b6359]">
                  produit{storeProductsCount > 1 ? 's' : ''}
                </span>
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <Link
              to="/contact"
              className="h-10 px-5 inline-flex items-center justify-center bg-[#1c1c1c] text-white text-[11px] font-bold uppercase tracking-[.14em] hover:bg-[#2f2f2f] transition"
            >
              Contacter la boutique
            </Link>
            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              className="h-10 px-5 inline-flex items-center justify-center border border-[#1c1c1c] text-[#1c1c1c] text-[11px] font-semibold uppercase tracking-[.12em] hover:bg-[#1c1c1c] hover:text-white transition"
            >
              Voir les informations
            </button>
          </div>
        </div>
      </section>

      {catCards.length > 1 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6">
          <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden -mx-4 px-4 sm:mx-0 sm:px-0">
            {catCards.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => applyCategory(c.slug)}
                className={`snap-start shrink-0 w-[168px] sm:w-[200px] flex items-center gap-3 p-2 rounded-md text-left transition ${
                  category === c.slug
                    ? 'bg-[#f1e5c9] ring-1 ring-[#9a752f]'
                    : 'bg-white border border-[#ece5d9] hover:border-[#9a752f]'
                }`}
              >
                <div className="w-[56px] h-[64px] bg-[#efe8db] overflow-hidden rounded shrink-0">
                  {c.image ? (
                    <img src={c.image} alt={c.name} className="w-full h-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold uppercase tracking-[.12em] text-[#1c1c1c] leading-tight line-clamp-2">
                    {c.name}
                  </div>
                  <div className="text-[10px] text-[#9a752f] mt-0.5 underline">Découvrir</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {newArrivals.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8">
          <div className="flex items-end justify-between mb-4">
            <div>
              <h2 className="font-display text-[22px] sm:text-[26px] text-[#1c1c1c] leading-tight">
                Nos nouveautés
              </h2>
              <div className="text-[11px] text-[#8b8378] mt-1">
                Les derniers articles ajoutés par {store.name}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setCategory('')
                scrollToCollection()
              }}
              className="text-[11px] font-bold uppercase tracking-[.14em] text-[#1c1c1c] hover:text-[#9a752f] underline"
            >
              Voir tout
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-8">
            {newArrivals.map((p) => (
              <StoreProductCard
                key={p.id}
                product={p}
                wished={isWished(p)}
                onToggleWishlist={toggleWishlist}
                onAddToCart={addToCart}
                busy={busyId === p.id}
                storeName={store.name}
              />
            ))}
          </div>
        </section>
      )}

      {bestSellers.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10">
          <div className="flex items-end justify-between mb-4">
            <div>
              <h2 className="font-display text-[22px] sm:text-[26px] text-[#1c1c1c] leading-tight">
                Nos meilleures ventes
              </h2>
              <div className="text-[11px] text-[#8b8378] mt-1">
                Les coups de cœur de la boutique
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-8">
            {bestSellers.map((p) => (
              <StoreProductCard
                key={p.id}
                product={p}
                wished={isWished(p)}
                onToggleWishlist={toggleWishlist}
                onAddToCart={addToCart}
                busy={busyId === p.id}
                storeName={store.name}
              />
            ))}
          </div>
        </section>
      )}

      <section
        ref={collectionRef}
        id="collection"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12 scroll-mt-20"
      >
        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="font-display text-[22px] sm:text-[26px] text-[#1c1c1c] leading-tight">
              Toute notre collection
            </h2>
            <div className="text-[11px] text-[#8b8378] mt-1">
              {collectionTotal} produit{collectionTotal > 1 ? 's' : ''}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#ece5d9] rounded-lg p-3 sm:p-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4 relative">
              <input
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value)
                  setPage(1)
                }}
                placeholder="Rechercher un produit…"
                className="w-full h-10 pl-9 pr-3 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[13px] outline-none focus:border-[#9a752f]"
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8b8378] text-[13px]">⌕</span>
            </div>
            <div className="sm:col-span-3">
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value)
                  setPage(1)
                }}
                className="w-full h-10 px-3 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[13px] outline-none focus:border-[#9a752f]"
              >
                <option value="">Toutes catégories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <input
                type="number"
                value={priceMin}
                onChange={(e) => {
                  setPriceMin(e.target.value)
                  setPage(1)
                }}
                placeholder="Prix min"
                className="w-full h-10 px-3 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[13px] outline-none focus:border-[#9a752f]"
              />
            </div>
            <div className="sm:col-span-2">
              <input
                type="number"
                value={priceMax}
                onChange={(e) => {
                  setPriceMax(e.target.value)
                  setPage(1)
                }}
                placeholder="Prix max"
                className="w-full h-10 px-3 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[13px] outline-none focus:border-[#9a752f]"
              />
            </div>
            <div className="sm:col-span-1">
              <select
                value={ordering}
                onChange={(e) => {
                  setOrdering(e.target.value)
                  setPage(1)
                }}
                className="w-full h-10 px-2 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[12px] outline-none focus:border-[#9a752f]"
              >
                {ORDERS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-[#f0eae0]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked)
                  setPage(1)
                }}
                className="accent-[#9a752f]"
              />
              <span className="text-[12px] text-[#3f3831]">En stock uniquement</span>
            </label>
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] font-semibold text-[#6b6359] hover:text-[#1c1c1c] underline"
            >
              Réinitialiser les filtres
            </button>
          </div>
        </div>

        {collectionQ.isLoading ? (
          <div className="py-16 text-center text-[13px] text-[#6b6359]">
            Chargement de la collection…
          </div>
        ) : collectionProducts.length === 0 ? (
          <div className="bg-white border border-[#ece5d9] rounded-lg p-12 text-center">
            <div className="font-display text-[20px] text-[#1c1c1c] mb-1">
              Aucun produit trouvé
            </div>
            <div className="text-[12px] text-[#6b6359] mb-4">
              Essayez d’élargir votre recherche ou de réinitialiser les filtres.
            </div>
            <button
              onClick={resetFilters}
              className="inline-flex h-10 px-5 items-center bg-[#1c1c1c] text-white text-[11px] font-bold uppercase tracking-[.14em]"
            >
              Réinitialiser
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-8">
            {collectionProducts.map((p) => (
              <StoreProductCard
                key={p.id}
                product={p}
                wished={isWished(p)}
                onToggleWishlist={toggleWishlist}
                onAddToCart={addToCart}
                busy={busyId === p.id}
                storeName={store.name}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-10">
            <button
              onClick={() => setPage((v) => Math.max(1, v - 1))}
              disabled={page <= 1}
              className="h-10 px-4 border border-[#ddd5c8] bg-white text-[12px] font-semibold text-[#1c1c1c] disabled:opacity-40 hover:border-[#9a752f] rounded-md transition"
            >
              Précédent
            </button>
            <span className="text-[12px] text-[#6b6359]">
              Page {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
              disabled={page >= totalPages}
              className="h-10 px-4 border border-[#ddd5c8] bg-white text-[12px] font-semibold text-[#1c1c1c] disabled:opacity-40 hover:border-[#9a752f] rounded-md transition"
            >
              Suivant
            </button>
          </div>
        )}
      </section>

      {infoOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInfoOpen(false)}
        >
          <div
            className="bg-white rounded-lg border border-[#ece5d9] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-[#f0eae0] flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-[.18em] font-bold text-[#9a752f] mb-1">
                  Informations boutique
                </div>
                <h3 className="font-display text-[20px] text-[#1c1c1c]">{store.name}</h3>
              </div>
              <button
                onClick={() => setInfoOpen(false)}
                className="w-9 h-9 rounded-full border border-[#ece5d9] text-[#6b6359] hover:bg-[#faf7f2] text-lg leading-none"
                aria-label="Fermer"
              >
                ×
              </button>
            </div>

            <div className="p-6 space-y-5">
              {store.description && (
                <div>
                  <div className="text-[10px] uppercase tracking-[.14em] text-[#8b8378] font-bold mb-2">
                    Description
                  </div>
                  <p className="text-[13px] text-[#3f3831] whitespace-pre-line leading-relaxed">
                    {store.description}
                  </p>
                </div>
              )}

              <div>
                <div className="text-[10px] uppercase tracking-[.14em] text-[#8b8378] font-bold mb-2">
                  Contact
                </div>
                <div className="space-y-1.5 text-[13px] text-[#3f3831]">
                  {store.seller_name && (
                    <div>
                      Vendeur : <strong>{store.seller_name}</strong>
                    </div>
                  )}
                  {store.seller_email && (
                    <div>
                      Email :{' '}
                      <a href={`mailto:${store.seller_email}`} className="text-[#9a752f] underline">
                        {store.seller_email}
                      </a>
                    </div>
                  )}
                  {store.seller_phone && (
                    <div>
                      Téléphone : <strong>{store.seller_phone}</strong>
                    </div>
                  )}
                  {(store.city || store.country) && (
                    <div>
                      Localisation : {[store.city, store.country].filter(Boolean).join(', ')}
                    </div>
                  )}
                </div>
              </div>

              {paymentMethods.length > 0 && (
                <div>
                  <div className="text-[10px] uppercase tracking-[.14em] text-[#8b8378] font-bold mb-2">
                    Modes de paiement acceptés
                  </div>
                  <div className="space-y-2">
                    {paymentMethods.map((pm) => (
                      <div key={pm.id} className="border border-[#ece5d9] rounded-md p-3 bg-[#faf7f2]">
                        <div className="text-[13px] font-semibold text-[#1c1c1c]">{pm.name}</div>
                        {pm.description && (
                          <div className="text-[11px] text-[#6b6359] mt-0.5">{pm.description}</div>
                        )}
                        {pm.account_name && (
                          <div className="text-[11px] text-[#3f3831] mt-1">
                            Titulaire : <strong>{pm.account_name}</strong>
                          </div>
                        )}
                        {pm.account_number && (
                          <div className="text-[11px] text-[#3f3831] font-mono mt-0.5">
                            {pm.account_number}
                          </div>
                        )}
                        {pm.instructions && (
                          <div className="text-[11px] text-[#6b6359] italic mt-1">{pm.instructions}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#f0eae0] bg-[#faf7f2] flex justify-end">
              <button
                onClick={() => setInfoOpen(false)}
                className="h-10 px-5 bg-[#1c1c1c] text-white text-[11px] font-bold uppercase tracking-[.14em] rounded-md"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[70] px-4 py-3 rounded-lg shadow-lg text-[12px] font-semibold ${
            toast.type === 'ok' ? 'bg-[#1f6b43] text-white' : 'bg-[#a33a3a] text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </main>
  )
}

export default StoreDetail