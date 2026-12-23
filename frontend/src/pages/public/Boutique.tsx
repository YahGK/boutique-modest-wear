import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { ProductCard } from '../../components/product/ProductCard'
import type { Product, ThemeKey } from '../../lib/types'

interface StorePublic {
  id: number
  slug: string
  name: string
  description?: string
  logo?: string
  cover?: string
  products?: Product[]
}

export function Boutique() {
  const { slug } = useParams<{ slug: string }>()

  const BOUTIQUE_API_PATH = '/boutiques'  // ← à adapter selon diagnostic (ex. '/stores')
  const { data: store, isLoading, error } = useQuery<StorePublic>({
    queryKey: ['boutique-public', slug],
    queryFn: async () => (await api.get(`${BOUTIQUE_API_PATH}/${slug}/`)).data,
    enabled: !!slug,
  })

  if (isLoading) {
    return <main className="shell py-20 text-center text-muted">Chargement…</main>
  }

  if (error || !store) {
    return (
      <main className="shell py-20 text-center">
        <h1 className="font-display text-3xl mb-3">Boutique introuvable</h1>
        <Link to="/boutique" className="text-link">Retour à la boutique</Link>
      </main>
    )
  }

  const products = store.products ?? []

  return (
    <main>
      <section className="relative h-[280px] lg:h-[360px] overflow-hidden bg-paper-warm">
        {store.cover && (
          <img src={store.cover} alt={store.name} className="absolute inset-0 w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute bottom-6 left-6 right-6">
          <div className="shell flex items-end gap-4">
            {store.logo && (
              <img src={store.logo} alt="" className="w-20 h-20 rounded-full object-cover border-2 border-white" />
            )}
            <div className="text-white">
              <h1 className="font-display text-[clamp(28px,4vw,44px)] leading-none font-medium">
                {store.name}
              </h1>
              {store.description && (
                <p className="mt-2 max-w-[500px] text-[13px] text-white/85">{store.description}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-14">
        <div className="mb-8">
          <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-2">
            — La sélection
          </div>
          <h2 className="font-display text-[clamp(28px,3.5vw,44px)] leading-[1.05] font-normal">
            Nos <em className="italic text-accent">pièces.</em>
          </h2>
        </div>

        {products.length === 0 ? (
          <div className="store-empty">
            <h2>Aucun produit pour le moment</h2>
            <p>Cette boutique n'a pas encore de produits publiés.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} theme={p.theme as ThemeKey} />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}