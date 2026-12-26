import { useEffect, useMemo, useState } from 'react'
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
  theme?: string
}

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

const fmtFDJ = (v: number | string | null | undefined) => {
  const n = Number(v ?? 0)
  return `${Math.round(n).toLocaleString('fr-FR')} FDJ`
}

const productImage = (p: Product) => p.main_image || p.image || ''
const productPrice = (p: Product) => Number(p.effective_price ?? p.promo_price ?? p.base_price ?? 0)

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

export function StoreDetail() {
  const { slug: rawSlug } = useParams()
  const slug = rawSlug || ''
  const qc = useQueryClient()

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [ordering, setOrdering] = useState('-created_at')
  const [page, setPage] = useState(1)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [heroIdx, setHeroIdx] = useState(0)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg })
    window.setTimeout(() => setToast(null), 2500)
  }

  const storeQ = useQuery<StoreInfo>({
    queryKey: ['public-store', slug],
    queryFn: async () => (await api.get(`/stores/${slug}/`)).data,
    enabled: !!slug,
  })

  const productsQ = useQuery({
    queryKey: ['store-products', slug, search, category, ordering, page],
    queryFn: async () => {
      const params: Record<string, string | number> = {
        seller: slug,
        page,
        ordering,
      }
      if (search.trim()) params.search = search.trim()
      if (category) params.category = category
      return (await api.get('/products/', { params })).data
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

  const wishlistQ = useQuery({
    queryKey: ['wishlist'],
    queryFn: async () => (await api.get('/wishlist/')).data,
    staleTime: 30 * 1000,
  })

  const store = storeQ.data
  const products: Product[] = productsQ.data?.results ?? []
  const total: number = productsQ.data?.count ?? 0
  const perPage = 15
  const totalPages = Math.max(1, Math.ceil(total / perPage))

  const categoriesRaw = categoriesQ.data
  const categories: Array<{ id: number; name: string; slug: string }> = useMemo(() => {
    if (Array.isArray(categoriesRaw)) return categoriesRaw
    return categoriesRaw?.results || []
  }, [categoriesRaw])

  const cartItems = useMemo(() => {
    const raw = cartQ.data
    if (Array.isArray(raw)) return raw
    return raw?.items || []
  }, [cartQ.data])
  const cartCount = cartItems.reduce((acc: number, it: any) => acc + Number(it.quantity || 1), 0)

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

  const isWished = (p: Product) => wishlistIds.has(p.slug) || wishlistIds.has(`id:${p.id}`)

  const heroImages = useMemo(() => {
    const arr: string[] = []
    if (store?.cover) arr.push(store.cover)
    for (const p of products.slice(0, 3)) {
      const img = productImage(p)
      if (img && !arr.includes(img)) arr.push(img)
    }
    return arr.slice(0, 4)
  }, [store?.cover, products])

  useEffect(() => {
    if (heroImages.length <= 1) return
    const id = window.setInterval(() => {
      setHeroIdx((i) => (i + 1) % heroImages.length)
    }, 4000)
    return () => window.clearInterval(id)
  }, [heroImages.length])

  const scrollToProducts = () => {
    document.getElementById('produits')?.scrollIntoView({ behavior: 'smooth' })
  }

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
      const inStock = variants.filter((v: any) => Number(v.stock || 0) > 0)
      const chosen = inStock[0] || variants[0]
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

  if (storeQ.isLoading) {
    return <main className="py-24 text-center text-[13px] text-muted bg-white">Chargement de la boutique…</main>
  }

  if (storeQ.isError || !store) {
    return (
      <main className="py-24 text-center max-w-md mx-auto px-4">
        <div className="text-[20px] font-semibold text-ink mb-2">Boutique introuvable</div>
        <p className="text-[13px] text-muted mb-6">Cette boutique n’existe pas ou n’est plus active.</p>
        <Link to="/boutiques" className="inline-flex h-11 px-6 items-center bg-ink text-white text-[12px] font-bold uppercase tracking-[.14em]">
          Retour aux boutiques
        </Link>
      </main>
    )
  }

  const heroImg = heroImages[heroIdx] || store.cover || ''
  const tagline = (store.description || '').split('\n')[0]?.trim() || 'Silhouettes modernes. Élégance sans effort.'
  const catCards = [
    { key: '__new__', label: 'Nouveautés', slug: '', image: products[0] ? productImage(products[0]) : heroImg },
    ...categories.slice(0, 4).map((c) => ({
      key: String(c.id),
      label: c.name,
      slug: c.slug,
      image: productImage(products.find((p) => (p.category_name || '').toLowerCase() === c.name.toLowerCase()) || products[0] || ({} as Product)) || heroImg,
    })),
  ].slice(0, 5)

  return (
    <main className="bg-white min-h-screen pb-0">
      {/* Barre annonce */}
      <div className="bg-[#141414] text-white text-[11px]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-9 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white/90">
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M3 7h11v10H3zM14 10h4l3 3v4h-7z" />
              <circle cx="7" cy="17" r="1.6" /><circle cx="17" cy="17" r="1.6" />
            </svg>
            <span>Livraison offerte dès 10 000 FDJ</span>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-white/80 text-[10px] tracking-[.14em] uppercase">
            <span>FR</span><span className="opacity-40">|</span><span className="opacity-70">AR</span>
          </div>
        </div>
      </div>

      {/* Header boutique */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#ece7df]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-[66px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              className="lg:hidden w-9 h-9 flex items-center justify-center text-ink"
              aria-label="Menu"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            <Link to={`/boutiques/${store.slug}`} className="flex items-center gap-2.5 min-w-0">
              {store.logo ? (
                <img src={store.logo} alt={store.name} className="w-8 h-8 object-contain shrink-0" />
              ) : (
                <span className="font-display text-[22px] leading-none text-[#1c1c1c]">
                  {(store.seller_name || store.name || 'B').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="font-display text-[17px] sm:text-[20px] tracking-[.04em] uppercase text-[#1c1c1c] truncate">
                {store.name}
              </span>
            </Link>
          </div>

          <nav className="hidden lg:flex items-center gap-7 text-[11px] font-semibold uppercase tracking-[.16em] text-[#1c1c1c]">
            <button type="button" onClick={() => { setCategory(''); setPage(1); scrollToProducts() }} className="hover:text-[#9a752f] transition">
              Nouveautés
            </button>
            {categories.slice(0, 4).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => { setCategory(c.slug); setPage(1); scrollToProducts() }}
                className="hover:text-[#9a752f] transition uppercase"
              >
                {c.name}
              </button>
            ))}
            <button type="button" onClick={scrollToProducts} className="hover:text-[#9a752f] transition">
              Tout voir
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={scrollToProducts}
              className="w-9 h-9 flex items-center justify-center text-[#1c1c1c] hover:text-[#9a752f]"
              aria-label="Rechercher"
            >
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
              </svg>
            </button>
            <Link to="/login" className="w-9 h-9 flex items-center justify-center text-[#1c1c1c] hover:text-[#9a752f]" aria-label="Compte">
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="8" r="3.5" /><path d="M5 20c1.5-3.5 4-5 7-5s5.5 1.5 7 5" />
              </svg>
            </Link>
            <Link to="/panier" className="relative w-9 h-9 flex items-center justify-center text-[#1c1c1c] hover:text-[#9a752f]" aria-label="Panier">
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M6 8h12l-1 11H7L6 8z" /><path d="M9 8V6a3 3 0 016 0v2" />
              </svg>
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#1c1c1c] text-white text-[9px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {mobileMenu && (
          <div className="lg:hidden border-t border-[#ece7df] bg-white px-4 py-3 space-y-2">
            <button type="button" onClick={() => { setCategory(''); setPage(1); setMobileMenu(false); scrollToProducts() }} className="block w-full text-left py-2 text-[12px] font-bold uppercase tracking-[.14em]">
              Nouveautés
            </button>
            {categories.map((c) => (
              <button key={c.id} type="button" onClick={() => { setCategory(c.slug); setPage(1); setMobileMenu(false); scrollToProducts() }} className="block w-full text-left py-2 text-[12px] font-bold uppercase tracking-[.14em]">
                {c.name}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* HERO */}
      <section className="relative bg-[#d9cbc0] overflow-hidden">
        <div className="max-w-[1320px] mx-auto grid md:grid-cols-2 min-h-[380px] md:min-h-[470px]">
          <div className="relative z-10 flex flex-col justify-center px-6 sm:px-10 py-10 md:py-14">
            <div className="text-[11px] uppercase tracking-[.18em] text-[#6c5b4d] mb-2">
              {store.seller_name || store.name}
            </div>
            <h1 className="font-display text-[34px] sm:text-[42px] md:text-[50px] leading-[1.06] text-[#1f1f1f] mb-3">
              {store.name || 'Timeless Style'}
            </h1>
            <p className="text-[13px] sm:text-[14px] text-[#3f3831] max-w-[360px] leading-relaxed mb-6">
              {tagline}
            </p>
            <div>
              <button
                type="button"
                onClick={scrollToProducts}
                className="inline-flex items-center justify-center h-11 px-6 bg-[#181818] text-white text-[11px] font-bold uppercase tracking-[.16em] hover:bg-[#2b2b2b] transition"
              >
                Shop New Arrivals
              </button>
            </div>
          </div>

          <div className="relative min-h-[280px] md:min-h-full bg-[#cdbcad]">
            {heroImg ? (
              <img src={heroImg} alt={store.name} className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#d9cbc0] to-[#b8a392]" />
            )}
          </div>
        </div>

        {heroImages.length > 1 && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20">
            {heroImages.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setHeroIdx(i)}
                className={`w-2 h-2 rounded-full transition ${i === heroIdx ? 'bg-[#181818]' : 'bg-white/70'}`}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Catégories façon maquette */}
      <section className="bg-white border-b border-[#efeae2]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {catCards.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => { setCategory(c.slug); setPage(1); scrollToProducts() }}
                className="flex items-center gap-3 bg-[#f6f2ec] hover:bg-[#eee8df] transition p-2 text-left group"
              >
                <div className="w-[58px] h-[70px] bg-[#e7dfd5] overflow-hidden shrink-0">
                  {c.image ? (
                    <img src={c.image} alt={c.label} className="w-full h-full object-cover group-hover:scale-105 transition" />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-[.12em] text-[#1c1c1c] truncate">{c.label}</div>
                  <div className="text-[10px] text-[#6f675e] underline mt-0.5">Shop Now</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION PRODUITS */}
      <section id="produits" className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-[12px] sm:text-[13px] font-bold uppercase tracking-[.18em] text-[#1c1c1c]">
            {category ? (categories.find((c) => c.slug === category)?.name || 'Produits') : 'New Arrivals'}
          </h2>
          <button type="button" onClick={() => { setCategory(''); setSearch(''); setPage(1) }} className="text-[11px] uppercase tracking-[.12em] text-[#555] hover:text-[#1c1c1c] underline">
            View All
          </button>
        </div>

        {/* Recherche + tri discrets */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 mb-6">
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Rechercher un produit…"
            className="h-9 px-3 border border-[#e3ddd3] bg-[#faf8f5] text-[12px] outline-none focus:border-[#b99d6b] w-full sm:max-w-[260px]"
          />
          <select
            value={ordering}
            onChange={(e) => { setOrdering(e.target.value); setPage(1) }}
            className="h-9 px-2.5 border border-[#e3ddd3] bg-[#faf8f5] text-[12px] outline-none focus:border-[#b99d6b] sm:w-[170px]"
          >
            <option value="-created_at">Nouveautés</option>
            <option value="effective_price">Prix croissant</option>
            <option value="-effective_price">Prix décroissant</option>
            <option value="">Pertinence</option>
          </select>
          <div className="text-[11px] text-muted sm:ml-auto">{total} produit{total > 1 ? 's' : ''}</div>
        </div>

        {productsQ.isLoading ? (
          <div className="py-16 text-center text-[13px] text-muted">Chargement des produits…</div>
        ) : products.length === 0 ? (
          <div className="py-16 text-center">
            <div className="text-[15px] font-semibold text-ink mb-1">Aucun produit trouvé</div>
            <div className="text-[12px] text-muted">Essayez une autre recherche ou catégorie.</div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-8">
            {products.map((p) => {
              const img = productImage(p)
              const wished = isWished(p)
              const busy = busyId === p.id
              return (
                <div key={p.id} className="group">
                  <div className="relative aspect-[3/4] bg-[#f4f1ec] overflow-hidden">
                    <Link to={`/produit/${p.slug}`} className="block w-full h-full">
                      {img ? (
                        <img src={img} alt={p.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-muted">IMG</div>
                      )}
                    </Link>

                    <button
                      type="button"
                      onClick={() => void toggleWishlist(p)}
                      className={`absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 flex items-center justify-center shadow-sm transition ${wished ? 'text-[#b08d57]' : 'text-[#1c1c1c] hover:text-[#b08d57]'}`}
                      aria-label="Favoris"
                    >
                      <HeartIcon filled={wished} />
                    </button>

                    <div className="absolute inset-x-2 bottom-2 opacity-0 group-hover:opacity-100 transition">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void addToCart(p)}
                        className="w-full h-8 bg-[#181818] text-white text-[10px] font-bold uppercase tracking-[.12em] hover:bg-[#2b2b2b] disabled:opacity-50"
                      >
                        {busy ? 'Ajout…' : 'Ajouter au panier'}
                      </button>
                    </div>
                  </div>

                  <Link to={`/produit/${p.slug}`} className="block mt-2">
                    <div className="text-[12px] font-medium text-[#1c1c1c] leading-snug line-clamp-1">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-[#8b8378] mt-0.5 line-clamp-1">
                      {p.category_name || store.name}
                    </div>
                    <div className="text-[12px] font-bold text-[#1c1c1c] mt-1">
                      {fmtFDJ(productPrice(p))}
                    </div>
                  </Link>
                </div>
              )
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-10">
            <button
              onClick={() => setPage((v) => Math.max(1, v - 1))}
              disabled={page <= 1}
              className="h-9 px-4 border border-[#ddd5c8] text-[12px] font-semibold disabled:opacity-40 hover:border-[#b08d57] transition"
            >
              Précédent
            </button>
            <span className="text-[12px] text-muted">Page {page} / {totalPages}</span>
            <button
              onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
              disabled={page >= totalPages}
              className="h-9 px-4 border border-[#ddd5c8] text-[12px] font-semibold disabled:opacity-40 hover:border-[#b08d57] transition"
            >
              Suivant
            </button>
          </div>
        )}
      </section>

      {/* Informations boutique + paiement */}
      {(store.description || (store.payment_methods && store.payment_methods.length > 0)) && (
        <section className="border-t border-[#efeae2] bg-[#faf8f5]">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {store.description && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[.18em] text-[#8b8378] mb-2">À propos de la boutique</div>
                <p className="text-[13px] text-[#3f3831] whitespace-pre-line leading-relaxed">{store.description}</p>
              </div>
            )}
            {store.payment_methods && store.payment_methods.length > 0 && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[.18em] text-[#8b8378] mb-2">Modes de paiement</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {store.payment_methods.map((pm) => (
                    <div key={pm.id} className="border border-[#e6dfd5] bg-white p-3">
                      <div className="text-[12px] font-semibold text-[#1c1c1c]">{pm.name}</div>
                      {pm.description && <div className="text-[11px] text-muted mt-0.5">{pm.description}</div>}
                      {pm.account_number && (
                        <div className="text-[11px] font-mono text-[#3f3831] mt-1">{pm.account_number}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[70] px-4 py-3 rounded-xl shadow-lg text-[12px] font-semibold ${toast.type === 'ok' ? 'bg-[#1F6B43] text-white' : 'bg-[#A33A3A] text-white'}`}>
          {toast.msg}
        </div>
      )}
    </main>
  )
}
