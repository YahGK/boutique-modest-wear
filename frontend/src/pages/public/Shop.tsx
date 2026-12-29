import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ProductCard } from '../../components/product/ProductCard'
import { useShopProducts, type ShopFilters } from '../../hooks/useShopProducts'
import type { ThemeKey } from '../../lib/types'

const CATEGORIES: Array<{ value: string; label: string; param: 'genre' | 'theme' }> = [
  { value: 'femme', label: 'Femme', param: 'genre' },
  { value: 'homme', label: 'Homme', param: 'genre' },
  { value: 'enfant', label: 'Enfant', param: 'genre' },
  { value: 'accessoire', label: 'Accessoires', param: 'theme' },
  { value: 'cosmetique_naturel', label: 'Beauté', param: 'theme' },
]

const OWNERS = [
  { value: 'vendeur', label: 'Vendeur' },
  { value: 'administrateur', label: 'Administrateur' },
]

const ORDERINGS = [
  { value: '', label: 'Plus populaires' },
  { value: '-created_at', label: 'Nouveautés' },
  { value: 'effective_price', label: 'Prix croissant' },
  { value: '-effective_price', label: 'Prix décroissant' },
]

const MAX_PRICE = 50000

export function Shop() {
  const [searchParams, setSearchParams] = useSearchParams()

  const [localGenre, setLocalGenre] = useState('')
  const [localTheme, setLocalTheme] = useState('')
  const [localOwner, setLocalOwner] = useState('')
  const [localPriceMin, setLocalPriceMin] = useState(0)
  const [localPriceMax, setLocalPriceMax] = useState(MAX_PRICE)

  useEffect(() => {
    setLocalGenre(searchParams.get('genre') || '')
    setLocalTheme(searchParams.get('theme') || '')
    setLocalOwner(searchParams.get('is_platform') || '')
    setLocalPriceMin(Number(searchParams.get('price_min') || 0))
    setLocalPriceMax(Number(searchParams.get('price_max') || MAX_PRICE))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filters: ShopFilters = {
    genre: searchParams.get('genre') || undefined,
    theme: searchParams.get('theme') || undefined,
    category: searchParams.get('category') || undefined,
    seller: searchParams.get('seller') || undefined,
    is_platform: searchParams.get('is_platform') || undefined,
    ordering: searchParams.get('ordering') || undefined,
    price_min: searchParams.get('price_min') || undefined,
    price_max: searchParams.get('price_max') || undefined,
    search: searchParams.get('search') || undefined,
    page: searchParams.get('page') ? Number(searchParams.get('page')) : 1,
  }

  const { data, isLoading } = useShopProducts(filters)
  const products = data?.results ?? []
  const total = data?.count ?? 0

  const applyFilters = () => {
    const p = new URLSearchParams(searchParams)
    if (localGenre) p.set('genre', localGenre)
    else p.delete('genre')
    if (localTheme) p.set('theme', localTheme)
    else p.delete('theme')
    if (localOwner === 'administrateur') p.set('is_platform', 'true')
    else if (localOwner === 'vendeur') p.set('is_platform', 'false')
    else p.delete('is_platform')
    if (localPriceMin > 0) p.set('price_min', String(localPriceMin))
    else p.delete('price_min')
    if (localPriceMax < MAX_PRICE) p.set('price_max', String(localPriceMax))
    else p.delete('price_max')
    p.delete('page')
    setSearchParams(p)
  }

  const resetFilters = () => {
    const p = new URLSearchParams()
    const s = searchParams.get('search')
    if (s) p.set('search', s)
    setSearchParams(p)
    setLocalGenre('')
    setLocalTheme('')
    setLocalOwner('')
    setLocalPriceMin(0)
    setLocalPriceMax(MAX_PRICE)
  }

  const setOrdering = (value: string) => {
    const p = new URLSearchParams(searchParams)
    if (value) p.set('ordering', value)
    else p.delete('ordering')
    p.delete('page')
    setSearchParams(p)
  }

  return (
    <main>
      {/* HERO violet */}
      <section className="bg-gradient-to-r from-[#6B2D7B] via-[#8B3F9E] to-[#6B2D7B] py-12 lg:py-16">
        <div className="shell">
          <h1 className="font-display text-white text-[36px] lg:text-[52px] font-medium mb-2 leading-tight">
            Tous nos produits
          </h1>
          <p className="text-white/85 text-[14px] lg:text-[15px]">
            Découvrez notre large sélection de vêtements
          </p>
        </div>
      </section>

      <div className="shell py-8 lg:py-10">
        <div className="grid lg:grid-cols-[240px_1fr] gap-6 lg:gap-8">
          {/* SIDEBAR */}
          <aside className="bg-white rounded-2xl border border-[#E5D5E5] p-5 space-y-6 h-fit lg:sticky lg:top-24">
            {/* Catégorie */}
            <div>
              <h3 className="text-[12px] font-bold tracking-wider uppercase text-[#1A0F1F] mb-3">
                Catégorie
              </h3>
              <div className="space-y-2">
                {CATEGORIES.map((c) => {
                  const isGenre = c.param === 'genre'
                  const checked = isGenre ? localGenre === c.value : localTheme === c.value
                  return (
                    <label
                      key={c.value}
                      className="flex items-center gap-2 cursor-pointer text-[13px] text-[#3D2F42] hover:text-[#6B2D7B]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (isGenre) setLocalGenre(e.target.checked ? c.value : '')
                          else setLocalTheme(e.target.checked ? c.value : '')
                        }}
                        className="w-4 h-4 accent-[#6B2D7B]"
                      />
                      {c.label}
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Propriétaire */}
            <div>
              <h3 className="text-[12px] font-bold tracking-wider uppercase text-[#1A0F1F] mb-3">
                Propriétaire
              </h3>
              <div className="space-y-2">
                {OWNERS.map((o) => (
                  <label
                    key={o.value}
                    className="flex items-center gap-2 cursor-pointer text-[13px] text-[#3D2F42] hover:text-[#6B2D7B]"
                  >
                    <input
                      type="checkbox"
                      checked={localOwner === o.value}
                      onChange={(e) => setLocalOwner(e.target.checked ? o.value : '')}
                      className="w-4 h-4 accent-[#6B2D7B]"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </div>

            {/* Prix */}
            <div>
              <h3 className="text-[12px] font-bold tracking-wider uppercase text-[#1A0F1F] mb-3">
                Prix
              </h3>
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={MAX_PRICE}
                    value={localPriceMin}
                    onChange={(e) => setLocalPriceMin(Number(e.target.value) || 0)}
                    className="w-full border border-[#E5D5E5] rounded-lg px-2 py-1.5 text-[12px] focus:border-[#6B2D7B] outline-none"
                    placeholder="Min"
                  />
                  <input
                    type="number"
                    min={0}
                    max={MAX_PRICE}
                    value={localPriceMax}
                    onChange={(e) => setLocalPriceMax(Number(e.target.value) || MAX_PRICE)}
                    className="w-full border border-[#E5D5E5] rounded-lg px-2 py-1.5 text-[12px] focus:border-[#6B2D7B] outline-none"
                    placeholder="Max"
                  />
                </div>
                <div className="flex justify-between text-[11px] text-[#7A6B7D]">
                  <span>{localPriceMin} FDJ</span>
                  <span>{localPriceMax} FDJ</span>
                </div>
              </div>
            </div>

            {/* Boutons */}
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={applyFilters}
                className="w-full bg-[#6B2D7B] text-white text-[12px] font-semibold py-2.5 rounded-lg hover:bg-[#4A1F58] transition"
              >
                Appliquer
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="w-full border border-[#E5D5E5] text-[#1A0F1F] text-[12px] font-semibold py-2.5 rounded-lg hover:border-[#6B2D7B] transition"
              >
                Réinitialiser
              </button>
            </div>
          </aside>

          {/* GRILLE */}
          <div>
            <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
              <div className="text-[13px] text-[#3D2F42]">
                <strong className="text-[#1A0F1F]">{total}</strong> produit{total > 1 ? 's' : ''} trouvé{total > 1 ? 's' : ''}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-[#7A6B7D]">Trier par:</span>
                <select
                  value={filters.ordering || ''}
                  onChange={(e) => setOrdering(e.target.value)}
                  className="border border-[#E5D5E5] rounded-lg px-3 py-1.5 text-[12px] bg-white focus:border-[#6B2D7B] outline-none"
                >
                  {ORDERINGS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="aspect-[4/5] bg-[#F5F0FA] rounded-2xl animate-pulse" />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white border border-[#E5D5E5] rounded-2xl p-16 text-center">
                <h2 className="font-display text-2xl text-[#1A0F1F] mb-2">Aucun produit trouvé</h2>
                <p className="text-[13px] text-[#7A6B7D]">Essayez de modifier vos filtres.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} theme={p.theme as ThemeKey} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}