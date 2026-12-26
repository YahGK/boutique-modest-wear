import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

type Store = {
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
}

export function Stores() {
  const [search, setSearch] = useState('')
  const query = useQuery({
    queryKey: ['public-stores', search],
    queryFn: async () => {
      const res = await api.get('/stores/', { params: search ? { search } : {} })
      return (res.data?.results || []) as Store[]
    },
  })
  const stores = query.data || []

  return (
    <main className="shell py-12 max-w-[1200px] mx-auto px-4">
      <div className="mb-8">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-2">Nos partenaires</div>
        <h1 className="font-display text-[34px] sm:text-[42px] leading-tight mb-3">Boutiques</h1>
        <p className="text-muted max-w-2xl text-[14px]">
          Découvrez toutes les boutiques partenaires de Maison Modest. Chaque boutique a sa page officielle avec ses produits et ses moyens de paiement.
        </p>
      </div>

      <div className="mb-6">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher une boutique, une marque, une ville…"
          className="w-full max-w-md h-11 px-4 border border-line bg-surface text-[13px] outline-none focus:border-accent"
        />
      </div>

      {query.isLoading && (
        <div className="py-16 text-center text-[13px] text-muted">Chargement des boutiques…</div>
      )}
      {query.isError && (
        <div className="py-6 px-4 border border-red-300 bg-red-50 text-red-700 text-[13px]">
          Impossible de charger les boutiques.
        </div>
      )}
      {!query.isLoading && !query.isError && stores.length === 0 && (
        <div className="py-16 text-center text-muted">
          <div className="text-[15px] font-semibold text-ink mb-1">Aucune boutique trouvée</div>
          <div className="text-[12px]">Essayez une autre recherche.</div>
        </div>
      )}

      {stores.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {stores.map((s) => (
            <Link
              key={s.id}
              to={`/boutiques/${s.slug}`}
              className="group block border border-line bg-white overflow-hidden hover:border-accent transition"
            >
              <div className="aspect-[16/9] bg-[#EFEAE0] overflow-hidden">
                {s.cover ? (
                  <img src={s.cover} alt={s.name} className="w-full h-full object-cover group-hover:scale-[1.02] transition" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[11px] uppercase tracking-[.16em] text-muted">
                    {s.seller_name || s.name}
                  </div>
                )}
              </div>
              <div className="p-4 flex items-start gap-3">
                {s.logo ? (
                  <img src={s.logo} alt={s.name} className="w-12 h-12 rounded-full object-cover border border-line bg-[#F7F4EE] shrink-0" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#1B2B22] text-[#C9A96E] flex items-center justify-center text-[13px] font-bold shrink-0">
                    {(s.seller_name || s.name || 'B').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold text-ink truncate">{s.name}</div>
                  <div className="text-[11px] text-muted truncate">
                    {s.seller_name}{s.city ? ` · ${s.city}` : ''}
                  </div>
                  <div className="text-[11px] text-accent-dark font-semibold mt-1.5">
                    {s.products_count} produit{s.products_count > 1 ? 's' : ''}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  )
}
