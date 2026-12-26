import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'

type Product = {
  id: number
  slug: string
  name: string
  image: string
  base_price: number
  promo_price: number
  effective_price: number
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

type StoreDetailData = {
  id: number
  name: string
  slug: string
  logo: string
  cover: string
  city: string
  country: string
  description: string
  seller_name: string
  seller_email: string
  seller_phone: string
  products: Product[]
  payment_methods: PaymentMethod[]
}

export function StoreDetail() {
  const { slug } = useParams()
  const query = useQuery({
    queryKey: ['public-store', slug],
    queryFn: async () => {
      const res = await api.get(`/stores/${slug}/`)
      return res.data as StoreDetailData
    },
    enabled: !!slug,
  })
  const data = query.data

  if (query.isLoading) {
    return <main className="shell py-16 text-center text-[13px] text-muted">Chargement…</main>
  }
  if (query.isError || !data) {
    return (
      <main className="shell py-16 text-center max-w-md mx-auto">
        <div className="text-[18px] font-semibold text-ink mb-2">Boutique introuvable</div>
        <p className="text-muted text-[13px] mb-6">Cette boutique n’existe pas ou n’est plus active.</p>
        <Link to="/boutiques" className="btn">Retour aux boutiques</Link>
      </main>
    )
  }

  return (
    <main className="pb-16">
      <div className="w-full h-[220px] sm:h-[280px] bg-[#EFEAE0] relative overflow-hidden">
        {data.cover ? (
          <img src={data.cover} alt={data.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1B2B22] to-[#2A4536]" />
        )}
      </div>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="-mt-14 bg-white border border-line p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end gap-4 mb-8">
          {data.logo ? (
            <img src={data.logo} alt={data.name} className="w-20 h-20 rounded-full object-cover border-4 border-white bg-[#F7F4EE] -mt-14 sm:-mt-16 shrink-0" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-[#1B2B22] text-[#C9A96E] flex items-center justify-center text-[18px] font-bold border-4 border-white -mt-14 sm:-mt-16 shrink-0">
              {(data.seller_name || data.name || 'B').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-1">Boutique officielle</div>
            <h1 className="font-display text-[26px] sm:text-[32px] text-ink leading-tight">{data.name}</h1>
            <div className="text-[12px] text-muted mt-1">
              {data.seller_name}
              {(data.city || data.country) && ` · ${[data.city, data.country].filter(Boolean).join(', ')}`}
            </div>
          </div>
        </div>

        {data.description && (
          <div className="bg-white border border-line p-5 mb-6">
            <div className="text-[11px] font-bold uppercase tracking-[.14em] text-muted mb-2">À propos</div>
            <p className="text-[13px] text-ink whitespace-pre-line">{data.description}</p>
          </div>
        )}

        {data.payment_methods.length > 0 && (
          <div className="bg-white border border-line p-5 mb-8">
            <div className="mb-3">
              <div className="text-[11px] font-bold uppercase tracking-[.14em] text-muted mb-1">Modes de paiement acceptés</div>
              <p className="text-[12px] text-muted">Pour régler une commande auprès de {data.name}.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.payment_methods.map((pm) => (
                <div key={pm.id} className="border border-line bg-[#FCFBF8] p-4">
                  <div className="flex items-start gap-3">
                    {pm.icon && (
                      <img src={pm.icon} alt={pm.name} className="w-9 h-9 object-contain rounded border border-line bg-white" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-ink">{pm.name}</div>
                      {pm.description && (
                        <div className="text-[11px] text-muted mt-0.5">{pm.description}</div>
                      )}
                    </div>
                  </div>
                  {(pm.account_name || pm.account_number) && (
                    <div className="mt-3 pt-3 border-t border-line space-y-1 text-[12px]">
                      {pm.account_name && (
                        <div><span className="text-muted">Titulaire : </span><span className="font-semibold text-ink">{pm.account_name}</span></div>
                      )}
                      {pm.account_number && (
                        <div><span className="text-muted">Numéro : </span><span className="font-mono font-semibold text-ink">{pm.account_number}</span></div>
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

        <div className="mb-3">
          <h2 className="font-display text-[22px] text-ink">Produits de la boutique</h2>
          <div className="text-[12px] text-muted">{data.products.length} produit{data.products.length > 1 ? 's' : ''}</div>
        </div>
        {data.products.length === 0 ? (
          <div className="bg-white border border-line p-10 text-center text-muted text-[13px]">
            Cette boutique n’a pas encore de produits publiés.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {data.products.map((p) => (
              <Link key={p.id} to={`/produit/${p.slug}`} className="group block border border-line bg-white hover:border-accent transition">
                <div className="aspect-square bg-[#F7F4EE] overflow-hidden">
                  {p.image ? (
                    <img src={p.image} alt={p.name} className="w-full h-full object-cover group-hover:scale-[1.02] transition" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-muted">IMG</div>
                  )}
                </div>
                <div className="p-3">
                  <div className="text-[12px] font-semibold text-ink line-clamp-2 leading-snug">{p.name}</div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-[13px] font-bold text-ink">{p.effective_price.toLocaleString('fr-FR')} FDJ</span>
                    {p.promo_price > 0 && p.base_price > p.promo_price && (
                      <span className="text-[11px] text-muted line-through">{p.base_price.toLocaleString('fr-FR')} FDJ</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
