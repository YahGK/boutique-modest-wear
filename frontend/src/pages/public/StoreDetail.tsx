import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { ProductCard } from '../../components/product/ProductCard'
import type { Product, ThemeKey } from '../../lib/types'

type PaymentMethod = {
  id: number
  name: string
  description: string
  icon: string
  account_name: string
  account_number: string
  instructions: string
}

type StoreInfo = {
  id: number
  name: string
  slug: string
  logo: string
  cover: string
  city: string
  country: string
  description: string
  seller_name: string
  products_count: number
  payment_methods?: PaymentMethod[]
}

const ORDERS = [
  { value: '', label: 'Pertinence' },
  { value: '-created_at', label: 'Nouveautés' },
  { value: 'effective_price', label: 'Prix croissant' },
  { value: '-effective_price', label: 'Prix décroissant' },
]

export function StoreDetail() {
  const { slug } = useParams()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [ordering, setOrdering] = useState('')
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [page, setPage] = useState(1)

  const carouselRef = useRef<HTMLDivElement | null>(null)

  const storeQ = useQuery<StoreInfo>({
    queryKey: ['public-store', slug],
    queryFn: async () => (await api.get(`/stores/${slug}/`)).data,
    enabled: !!slug,
  })

  const productsQ = useQuery({
    queryKey: ['store-products', slug, search, category, ordering, priceMin, priceMax, page],
    queryFn: async () => {
      const params: Record<string, string | number> = { seller: slug ?? '', page }
      if (search.trim()) params.search = search.trim()
      if (category) params.category = category
      if (ordering) params.ordering = ordering
      if (priceMin) params.price_min = priceMin
      if (priceMax) params.price_max = priceMax
      return (await api.get('/products/', { params })).data
    },
    enabled: !!slug,
  })

  const topProductsQ = useQuery({
    queryKey: ['store-top-products', slug],
    queryFn: async () => {
      const res = await api.get('/products/', { params: { seller: slug ?? '', ordering: '-created_at', page: 1 } })
      const arr = (res.data?.results || []) as Product[]
      return arr.slice(0, 4)
    },
    enabled: !!slug,
  })

  const categoriesQ = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await api.get('/products/categories/')).data,
    staleTime: 5 * 60 * 1000,
  })

  const store = storeQ.data
  const products: Product[] = productsQ.data?.results ?? []
  const total: number = productsQ.data?.count ?? 0
  const perPage = 12
  const totalPages = Math.max(1, Math.ceil(total / perPage))

  const topProducts: Product[] = topProductsQ.data || []

  const categoriesRaw = categoriesQ.data
  const categories: Array<{ id: number; name: string; slug: string }> = useMemo(() => {
    if (Array.isArray(categoriesRaw)) return categoriesRaw
    return categoriesRaw?.results || []
  }, [categoriesRaw])

  const paymentMethods: PaymentMethod[] = store?.payment_methods || []
  const hasFilters = !!(search || category || priceMin || priceMax || ordering)

  const resetFilters = () => {
    setSearch('')
    setCategory('')
    setOrdering('')
    setPriceMin('')
    setPriceMax('')
    setPage(1)
  }

  // Auto-scroll du carrousel (top produits)
  useEffect(() => {
    if (!topProducts.length) return
    const id = window.setInterval(() => {
      const el = carouselRef.current
      if (!el) return
      const cardWidth = el.clientWidth * 0.85
      const maxScroll = el.scrollWidth - el.clientWidth
      if (el.scrollLeft >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' })
      } else {
        el.scrollBy({ left: cardWidth, behavior: 'smooth' })
      }
    }, 4000)
    return () => window.clearInterval(id)
  }, [topProducts.length])

  const scrollCarousel = (dir: 1 | -1) => {
    const el = carouselRef.current
    if (!el) return
    const cardWidth = el.clientWidth * 0.85
    el.scrollBy({ left: cardWidth * dir, behavior: 'smooth' })
  }

  if (storeQ.isLoading) {
    return <main className="shell py-20 text-center text-[13px] text-muted">Chargement de la boutique…</main>
  }
  if (storeQ.isError || !store) {
    return (
      <main className="shell py-20 text-center max-w-md mx-auto">
        <div className="text-[20px] font-semibold text-ink mb-2">Boutique introuvable</div>
        <p className="text-[13px] text-muted mb-6">Cette boutique n’existe pas ou n’est plus active.</p>
        <Link to="/boutiques" className="btn">Retour aux boutiques</Link>
      </main>
    )
  }

  const heroImage = store.cover || (topProducts[0] as any)?.main_image || (topProducts[0] as any)?.image || ''
  const tagline = (store.description || '').split('\n')[0] || 'Élégance intemporelle, pudeur moderne.'

  return (
    <main className="pb-16 bg-[#FAF9F5] min-h-screen">
      {/* === BARRE BOUTIQUE (sticky) === */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center gap-4">
          <Link to={`/boutiques/${store.slug}`} className="flex items-center gap-3 shrink-0">
            {store.logo ? (
              <img src={store.logo} alt={store.name} className="w-9 h-9 rounded-full object-cover border border-line bg-[#F7F4EE]" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#1B2B22] text-[#C9A96E] flex items-center justify-center text-[12px] font-bold">
                {(store.seller_name || store.name || 'B').slice(0, 2).toUpperCase()}
              </div>
            )}
            <span className="font-display text-[16px] sm:text-[18px] text-ink whitespace-nowrap">{store.name}</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 ml-4 text-[12px] font-semibold uppercase tracking-[.12em] text-ink">
            <a href="#produits" className="hover:text-accent transition">Nouveautés</a>
            {categories.slice(0, 3).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => { setCategory(c.slug); setPage(1); document.getElementById('produits')?.scrollIntoView({ behavior: 'smooth' }) }}
                className="hover:text-accent transition uppercase"
              >
                {c.name}
              </button>
            ))}
          </nav>

          <div className="flex-1" />

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => document.getElementById('produits')?.scrollIntoView({ behavior: 'smooth' })}
              className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink hover:border-accent transition"
              title="Rechercher"
            >
              ⌕
            </button>
            <Link
              to="/panier"
              className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink hover:border-accent transition"
              title="Panier"
            >
              🛒
            </Link>
          </div>
        </div>
      </div>

      {/* === HERO === */}
      <section className="relative bg-[#EFEAE0] overflow-hidden">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center py-8 sm:py-14">
          <div className="order-2 md:order-1">
            <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
              {store.seller_name || store.name}
              {(store.city || store.country) && ` · ${[store.city, store.country].filter(Boolean).join(', ')}`}
            </div>
            <h1 className="font-display text-[34px] sm:text-[46px] leading-[1.05] text-ink mb-3">
              {store.name}
            </h1>
            <p className="text-[13px] sm:text-[15px] text-[#4B463E] max-w-md mb-6 leading-relaxed">
              {tagline}
            </p>
            <div className="flex items-center gap-3">
              <a
                href="#produits"
                className="inline-flex items-center justify-center h-11 px-6 bg-ink text-white text-[12px] font-bold uppercase tracking-[.14em] hover:bg-[#243B2F] transition"
              >
                Découvrir les produits
              </a>
              <Link
                to="/boutiques"
                className="inline-flex items-center justify-center h-11 px-5 border border-ink text-ink text-[12px] font-semibold uppercase tracking-[.12em] hover:bg-white transition"
              >
                Toutes les boutiques
              </Link>
            </div>
          </div>

          <div className="order-1 md:order-2">
            <div className="aspect-[4/3] md:aspect-[5/4] bg-white border border-line overflow-hidden">
              {heroImage ? (
                <img src={heroImage} alt={store.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#1B2B22] to-[#2A4536]" />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* === CATEGORIES (rangée pastilles) === */}
      {categories.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            <button
              type="button"
              onClick={() => { setCategory(''); setPage(1) }}
              className={`px-4 h-9 rounded-full border text-[12px] font-semibold whitespace-nowrap transition ${
                category === '' ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-accent'
              }`}
            >
              Tout
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => { setCategory(c.slug); setPage(1) }}
                className={`px-4 h-9 rounded-full border text-[12px] font-semibold whitespace-nowrap transition ${
                  category === c.slug ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-accent'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* === TOP 4 CARROUSEL === */}
      {topProducts.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8">
          <div className="flex items-end justify-between mb-3">
            <div>
              <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-1">Sélection</div>
              <h2 className="font-display text-[22px] sm:text-[26px] text-ink">Top produits de la boutique</h2>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollCarousel(-1)}
                className="w-9 h-9 border border-line bg-white text-ink hover:border-accent transition"
                aria-label="Précédent"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel(1)}
                className="w-9 h-9 border border-line bg-white text-ink hover:border-accent transition"
                aria-label="Suivant"
              >
                →
              </button>
            </div>
          </div>
          <div
            ref={carouselRef}
            className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {topProducts.map((p) => (
              <div
                key={p.id}
                className="snap-start shrink-0 w-[240px] sm:w-[280px]"
              >
                <ProductCard product={p} theme={((p as any).theme || 'femme') as ThemeKey} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* === FILTRES + GRILLE PRODUITS === */}
      <section id="produits" className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[22px] sm:text-[26px] text-ink">Tous les produits</h2>
          <div className="text-[12px] text-muted">{total} produit{total > 1 ? 's' : ''}</div>
        </div>

        <div className="bg-white border border-line p-3 sm:p-4 mb-5 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4 relative">
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Rechercher dans la boutique…"
              className="w-full h-10 pl-9 pr-3 border border-line bg-surface text-[13px] outline-none focus:border-accent"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-[13px]">⌕</span>
          </div>
          <div className="sm:col-span-3">
            <select
              value={category}
              onChange={(e) => { setCategory(e.target.value); setPage(1) }}
              className="w-full h-10 px-3 border border-line bg-surface text-[13px] outline-none focus:border-accent"
            >
              <option value="">Toutes catégories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <input
              type="number"
              value={priceMin}
              onChange={(e) => { setPriceMin(e.target.value); setPage(1) }}
              placeholder="Prix min"
              className="w-full h-10 px-3 border border-line bg-surface text-[13px] outline-none focus:border-accent"
            />
          </div>
          <div className="sm:col-span-2">
            <input
              type="number"
              value={priceMax}
              onChange={(e) => { setPriceMax(e.target.value); setPage(1) }}
              placeholder="Prix max"
              className="w-full h-10 px-3 border border-line bg-surface text-[13px] outline-none focus:border-accent"
            />
          </div>
          <div className="sm:col-span-1">
            <select
              value={ordering}
              onChange={(e) => { setOrdering(e.target.value); setPage(1) }}
              className="w-full h-10 px-2 border border-line bg-surface text-[12px] outline-none focus:border-accent"
            >
              {ORDERS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {productsQ.isLoading ? (
          <div className="bg-white border border-line p-12 text-center text-muted text-[13px]">Chargement des produits…</div>
        ) : products.length === 0 ? (
          <div className="bg-white border border-line p-12 text-center">
            <div className="text-[15px] font-semibold text-ink mb-1">Aucun produit trouvé</div>
            <div className="text-[12px] text-muted mb-4">
              {hasFilters
                ? 'Essayez d’élargir votre recherche ou de réinitialiser les filtres.'
                : 'Cette boutique n’a pas encore publié de produits.'}
            </div>
            {hasFilters && (
              <button onClick={resetFilters} className="btn">Réinitialiser les filtres</button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {products.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                theme={((p as any).theme || 'femme') as ThemeKey}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-8">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="h-10 px-4 border border-line bg-white text-[13px] font-semibold text-ink disabled:opacity-40 hover:border-accent transition"
            >
              Précédent
            </button>
            <div className="text-[12px] text-muted">Page {page} / {totalPages}</div>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="h-10 px-4 border border-line bg-white text-[13px] font-semibold text-ink disabled:opacity-40 hover:border-accent transition"
            >
              Suivant
            </button>
          </div>
        )}
      </section>

      {/* === DESCRIPTION + PAIEMENT === */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10 space-y-6">
        {store.description && (
          <div className="bg-white border border-line p-5">
            <div className="text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-2">À propos de la boutique</div>
            <p className="text-[13px] text-ink whitespace-pre-line leading-relaxed">{store.description}</p>
          </div>
        )}

        {paymentMethods.length > 0 && (
          <div className="bg-white border border-line p-5">
            <div className="mb-3">
              <div className="text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1">Modes de paiement acceptés</div>
              <p className="text-[12px] text-muted">Pour régler une commande auprès de {store.name}.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {paymentMethods.map((pm) => (
                <div key={pm.id} className="border border-line bg-[#FCFBF8] p-4">
                  <div className="flex items-start gap-3">
                    {pm.icon && (
                      <img src={pm.icon} alt={pm.name} className="w-9 h-9 object-contain rounded border border-line bg-white" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-ink">{pm.name}</div>
                      {pm.description && <div className="text-[11px] text-muted mt-0.5">{pm.description}</div>}
                    </div>
                  </div>
                  {(pm.account_name || pm.account_number) && (
                    <div className="mt-3 pt-3 border-t border-line space-y-1 text-[12px]">
                      {pm.account_name && (
                        <div>
                          <span className="text-muted">Titulaire : </span>
                          <span className="font-semibold text-ink">{pm.account_name}</span>
                        </div>
                      )}
                      {pm.account_number && (
                        <div>
                          <span className="text-muted">Numéro : </span>
                          <span className="font-mono font-semibold text-ink">{pm.account_number}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {pm.instructions && (
                    <div className="mt-2 text-[11px] text-muted italic">{pm.instructions}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  )
}
