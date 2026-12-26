import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'

type TopProduct = {
  id: number
  slug: string
  name: string
  description: string
  image: string
  base_price: number
  effective_price: number
  seller_name: string
  store_slug: string
  store_name: string
}

type TopStore = {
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
  ventes_count: number
  note: number
  avis_count: number
  is_featured_store: boolean
  top_products?: TopProduct[]
}

const fmtFDJ = (v: number | string) =>
  `${Math.round(Number(v ?? 0)).toLocaleString('fr-FR')} FDJ`

export function TopBoutiques() {
  const q = useQuery<{ results: TopStore[] }>({
    queryKey: ['public-top-stores'],
    queryFn: async () => (await api.get('/stores/top/')).data,
    staleTime: 5 * 60 * 1000,
  })
  const stores = q.data?.results || []

  const allProducts: TopProduct[] = useMemo(() => {
    const out: TopProduct[] = []
    for (const s of stores) {
      if (s.top_products) {
        for (const p of s.top_products) out.push(p)
      }
    }
    return out
  }, [stores])

  const carouselProducts = useMemo(() => allProducts.slice(0, 4), [allProducts])

  const [activeIdx, setActiveIdx] = useState(0)
  const pausedRef = useRef(false)

  useEffect(() => {
    if (carouselProducts.length <= 1) return
    const id = window.setInterval(() => {
      if (pausedRef.current) return
      setActiveIdx((i) => (i + 1) % carouselProducts.length)
    }, 5000)
    return () => window.clearInterval(id)
  }, [carouselProducts.length])

  if (q.isLoading) {
    return (
      <main className="bg-[#faf7f2] min-h-screen py-20 text-center text-[13px] text-[#6b6359]">
        Chargement…
      </main>
    )
  }
  if (q.isError) {
    return (
      <main className="bg-[#faf7f2] min-h-screen py-20 text-center px-4">
        <div className="max-w-md mx-auto bg-white border border-[#efc7c7] text-[#a33a3a] p-6 rounded-lg text-[13px]">
          Impossible de charger les produits à l’honneur.
        </div>
      </main>
    )
  }
  if (carouselProducts.length === 0) {
    return (
      <main className="bg-[#faf7f2] min-h-screen py-20 text-center px-4">
        <div className="max-w-lg mx-auto bg-white border border-[#ece5d9] p-10 rounded-lg">
          <div className="font-display text-[22px] text-[#1c1c1c] mb-2">Aucun produit à mettre en avant</div>
          <div className="text-[13px] text-[#6b6359]">
            Les produits apparaîtront ici dès que les boutiques auront des articles approuvés.
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="bg-[#faf7f2] min-h-screen pb-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10 sm:pt-12 pb-6 text-center">
        <div className="text-[10px] font-bold tracking-[.24em] uppercase text-[#9a752f] mb-2">
          Sélection Modest Wear
        </div>
        <h1 className="font-display text-[30px] sm:text-[38px] md:text-[44px] text-[#1c1c1c] leading-tight">
          Nos produits à l’honneur
        </h1>
        <p className="text-[13px] sm:text-[14px] text-[#6b6359] mt-3 max-w-2xl mx-auto leading-relaxed">
          Découvrez les produits phares des boutiques qui font vivre Modest Wear.
        </p>
      </div>

      {/* CARROUSEL 4 PRODUITS — 40vh hauteur, 100% largeur, auto-scroll */}
      <section className="w-full sm:px-6">
        <div
          className="relative w-full overflow-hidden sm:rounded-lg bg-[#1c1c1c]"
          style={{ height: '40vh', minHeight: '320px', maxHeight: '520px' }}
          onMouseEnter={() => { pausedRef.current = true }}
          onMouseLeave={() => { pausedRef.current = false }}
        >
          {carouselProducts.map((p, i) => (
            <div
              key={`${p.store_slug}-${p.id}`}
              className={`absolute inset-0 transition-opacity duration-700 ${
                i === activeIdx ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              {p.image ? (
                <img src={p.image} alt={p.name} className="absolute inset-0 w-full h-full object-cover" />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-[#1c1c1c] to-[#3a2f1e]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/10" />

              <div className="absolute inset-0 flex items-end sm:items-center">
                <div className="w-full max-w-[1280px] mx-auto px-5 sm:px-10 pb-16 sm:pb-0">
                  <div className="max-w-[560px] text-white">
                    <div className="inline-flex items-center gap-2 mb-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#c9a96e] text-[#1c1c1c] text-[10px] font-bold uppercase tracking-[.14em]">
                        Top produit · {i + 1}
                      </span>
                    </div>

                    <Link to={`/boutiques/${p.store_slug}`} className="text-[11px] uppercase tracking-[.14em] text-white/85 hover:text-[#c9a96e] transition mb-2 inline-block">
                      {p.store_name}
                    </Link>

                    <h2 className="font-display text-[24px] sm:text-[34px] md:text-[42px] leading-tight mb-2">
                      {p.name}
                    </h2>

                    {p.description && (
                      <p className="text-[13px] sm:text-[14px] text-white/90 leading-relaxed line-clamp-2 mb-4 max-w-[480px]">
                        {p.description}
                      </p>
                    )}

                    <div className="flex items-center gap-5 mb-5">
                      <span className="text-[22px] sm:text-[26px] font-bold text-white">
                        {fmtFDJ(p.effective_price)}
                      </span>
                      {p.base_price > p.effective_price && (
                        <span className="text-[14px] text-white/60 line-through">
                          {fmtFDJ(p.base_price)}
                        </span>
                      )}
                    </div>

                    <Link
                      to={`/produit/${p.slug}`}
                      className="inline-flex h-11 px-6 items-center bg-white text-[#1c1c1c] text-[11px] font-bold uppercase tracking-[.14em] hover:bg-[#c9a96e] transition"
                    >
                      Voir le produit →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20">
            {carouselProducts.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveIdx(i)}
                className={`h-2.5 rounded-full transition-all ${
                  i === activeIdx ? 'bg-white w-7' : 'bg-white/50 w-2.5'
                }`}
                aria-label={`Produit ${i + 1}`}
              />
            ))}
          </div>

          {carouselProducts.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActiveIdx((i) => (i - 1 + carouselProducts.length) % carouselProducts.length)}
                className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 text-[#1c1c1c] items-center justify-center hover:bg-white z-20"
                aria-label="Précédent"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => setActiveIdx((i) => (i + 1) % carouselProducts.length)}
                className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 text-[#1c1c1c] items-center justify-center hover:bg-white z-20"
                aria-label="Suivant"
              >
                →
              </button>
            </>
          )}
        </div>
      </section>

      {/* PRODUITS — flex-start scroll horizontal, nom + description + prix */}
      {allProducts.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 mt-10">
          <div className="flex items-end justify-between mb-4">
            <div>
              <h3 className="font-display text-[22px] sm:text-[26px] text-[#1c1c1c] leading-tight">
                Tous les produits à découvrir
              </h3>
              <div className="text-[11px] text-[#8b8378] mt-1">
                Une sélection des meilleures boutiques de Modest Wear
              </div>
            </div>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {allProducts.map((p) => (
              <Link
                key={`${p.store_slug}-${p.id}`}
                to={`/produit/${p.slug}`}
                className="snap-start shrink-0 w-[240px] sm:w-[280px] bg-white border border-[#ece5d9] rounded-lg overflow-hidden hover:border-[#c9a96e] hover:shadow-[0_6px_18px_rgba(0,0,0,0.06)] transition-all group"
              >
                <div className="aspect-square bg-[#f2ece2] overflow-hidden">
                  {p.image ? (
                    <img
                      src={p.image}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-[#8b8378]">
                      Pas d’image
                    </div>
                  )}
                </div>
                <div className="p-3.5">
                  <div className="text-[10px] uppercase tracking-[.12em] text-[#9a752f] font-semibold mb-1 truncate">
                    {p.store_name}
                  </div>
                  <div className="text-[13px] font-semibold text-[#1c1c1c] leading-snug line-clamp-2">
                    {p.name}
                  </div>
                  {p.description && (
                    <div className="text-[11px] text-[#6b6359] mt-1.5 line-clamp-2 leading-relaxed">
                      {p.description}
                    </div>
                  )}
                  <div className="text-[13px] font-bold text-[#1c1c1c] mt-3">
                    {fmtFDJ(p.effective_price)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 mt-10 text-center">
        <Link
          to="/boutiques"
          className="inline-flex h-11 px-6 items-center bg-[#1c1c1c] text-white text-[11px] font-bold uppercase tracking-[.14em] hover:bg-[#2f2f2f] transition"
        >
          Voir toutes les boutiques
        </Link>
      </div>
    </main>
  )
}

export default TopBoutiques