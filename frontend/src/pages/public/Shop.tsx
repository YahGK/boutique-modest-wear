import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { useSearchParams } from 'react-router-dom'
import { ProductCard } from '../../components/product/ProductCard'
import { useShopProducts, type ShopFilters } from '../../hooks/useShopProducts'
import type { ThemeKey } from '../../lib/types'

const GENRES = [
  { value: '', label: 'Tous' },
  { value: 'femme', label: 'Femme' },
  { value: 'homme', label: 'Homme' },
  { value: 'enfant', label: 'Enfant' },
]

const ORDERINGS = [
  { value: '', label: 'Pertinence' },
  { value: '-created_at', label: 'Nouveautés' },
  { value: 'effective_price', label: 'Prix croissant' },
  { value: '-effective_price', label: 'Prix décroissant' },
]

export function Shop() {
  const { data: storesData } = useQuery({
    queryKey: ['public-stores-filter'],
    queryFn: async () => (await api.get('/stores/')).data,
    staleTime: 5 * 60 * 1000,
  })
  const storesList: Array<{ slug: string; name: string }> = storesData?.results || []

  const [searchParams, setSearchParams] = useSearchParams()

  const filters: ShopFilters = {
    genre: searchParams.get('genre') || undefined,
    category: searchParams.get('category') || undefined,
    search: searchParams.get('search') || undefined,
    ordering: searchParams.get('ordering') || undefined,
    price_min: searchParams.get('price_min') || undefined,
    price_max: searchParams.get('price_max') || undefined,
    seller: searchParams.get('seller') || undefined,
    page: searchParams.get('page') ? Number(searchParams.get('page')) : 1,
  }

  const { data, isLoading } = useShopProducts(filters)
  const products = data?.results ?? []
  const total = data?.count ?? 0

  const setFilter = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams)
    if (value) newParams.set(key, value)
    else newParams.delete(key)
    newParams.delete('page')
    setSearchParams(newParams)
  }

  return (
    <main className="shell py-10">
      <div className="mb-8">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
          — La boutique
        </div>
        <h1 className="font-display font-normal text-[clamp(34px,4.5vw,56px)] leading-[1.05] tracking-[-.02em]">
          Toutes nos <em className="italic text-accent">pièces.</em>
        </h1>
      </div>

      <div className="grid lg:grid-cols-[240px_1fr] gap-8">
        <aside className="space-y-6">
          <div>
            <div className="text-[10px] font-bold tracking-[.2em] uppercase text-accent-dark mb-3">
              Genre
            </div>
            <div className="space-y-1.5">
              {GENRES.map((g) => (
                <button
                  key={g.value}
                  onClick={() => setFilter('genre', g.value)}
                  className={`block w-full text-left py-1.5 text-[13px] transition-colors ${
                    (filters.genre || '') === g.value
                      ? 'text-accent-dark font-semibold'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold tracking-[.2em] uppercase text-accent-dark mb-3">
              Trier par
            </div>
            
      <div className="mb-4">
        <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-muted mb-1.5">Vendeur / Boutique</label>
        <select
          value={filters.seller || ''}
          onChange={(e) => setFilter('seller', e.target.value)}
          className="h-11 px-3 border border-line bg-surface text-[13px] outline-none focus:border-accent min-w-[220px]"
        >
          <option value="">Tous les vendeurs</option>
          {storesList.map((s) => (
            <option key={s.slug} value={s.slug}>{s.name}</option>
          ))}
        </select>
      </div>
<select
              value={filters.ordering || ''}
              onChange={(e) => setFilter('ordering', e.target.value)}
              className="w-full border border-line bg-surface px-3 py-2 text-[12px] text-ink outline-none focus:border-accent"
            >
              {ORDERINGS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </aside>

        <div>
          {isLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-[3/4] bg-paper-warm animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="store-empty">
              <h2>Aucun produit trouvé</h2>
              <p>Essayez de modifier vos filtres.</p>
            </div>
          ) : (
            <>
              <div className="mb-4 text-[11px] tracking-[.14em] uppercase text-muted">
                {total} produit{total > 1 ? 's' : ''}
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} theme={p.theme as ThemeKey} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  )
}