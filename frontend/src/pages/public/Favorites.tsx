import { Link } from 'react-router-dom'
import { useWishlist, useRemoveFromWishlist } from '../../hooks/useWishlist'
import { useAuthStore } from '../../stores/authStore'
import { FALLBACK_IMAGE_BY_THEME } from '../../lib/themeData'
import type { ThemeKey } from '../../lib/types'

export function FavoritesPage() {
  const user = useAuthStore((s) => s.user)
  const { data: wishlist = [], isLoading } = useWishlist()
  const removeMutation = useRemoveFromWishlist()

  if (!user) {
    return (
      <div className="shell py-16 md:py-20 px-4 text-center">
        <h1 className="font-display text-2xl md:text-3xl mb-3">Vos favoris</h1>
        <p className="text-muted mb-6 text-sm">Connectez-vous pour voir vos favoris.</p>
        <Link to="/login" className="btn">Se connecter</Link>
      </div>
    )
  }

  if (isLoading) {
    return <div className="shell py-16 md:py-20 text-center text-muted text-sm">Chargement...</div>
  }

  return (
    <div className="shell py-8 md:py-14">
      <div className="text-muted text-[10px] mb-3 md:mb-4">
        <Link to="/" className="border-b border-line">Accueil</Link> / Favoris
      </div>

      <div className="mb-5 md:mb-7">
        <div className="text-[9px] font-bold tracking-[.2em] uppercase text-accent mb-2">
          Votre sélection personnelle
        </div>
        <h1 className="font-display font-medium text-[28px] md:text-[clamp(34px,4vw,52px)] leading-[1.08]">
          Vos <em className="text-accent">favoris.</em>
        </h1>
        <p className="text-muted text-[12px] mt-2 md:mt-3 max-w-[430px]">
          Retrouvez ici les articles que vous avez enregistrés.
        </p>
      </div>

      {wishlist.length === 0 ? (
        <div className="store-empty">
          <h2>Votre liste est encore vide.</h2>
          <p>Appuyez sur le cœur d'un produit pour le garder à portée de main.</p>
          <Link to="/" className="btn">Explorer la boutique</Link>
        </div>
      ) : (
        <div className="store-grid">
          {wishlist.map((item) => {
            const p = item.product
            const img = p.main_image || FALLBACK_IMAGE_BY_THEME[p.theme as ThemeKey] || ''
            return (
              <article key={item.id} className="group">
                <div className="relative aspect-[3/4] bg-accent-soft overflow-hidden">
                  <Link to={`/produit/${p.slug}`}>
                    <img
                      src={img}
                      alt={p.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>
                  <button
                    onClick={() => removeMutation.mutate(p.slug)}
                    className="absolute top-2 right-2 md:top-2.5 md:right-2.5 w-8 h-8 md:w-9 md:h-9 rounded-full bg-white/90 flex items-center justify-center text-lg md:text-xl hover:bg-white"
                    title="Retirer des favoris"
                  >
                    ♥
                  </button>
                </div>
                <div className="pt-3 pb-1">
                  <div className="text-muted text-[9px] tracking-[.12em] uppercase">
                    {p.categories[0]?.name || p.theme_display}
                  </div>
                  <h3 className="mt-1 mb-1.5 font-display text-[16px] md:text-[19px] leading-[1.2] font-medium">
                    <Link to={`/produit/${p.slug}`}>{p.name}</Link>
                  </h3>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-[11px] md:text-[12px] font-bold">{p.effective_price} FDJ</span>
                    {p.promo_price && (
                      <span className="text-[10px] text-muted line-through">{p.base_price} FDJ</span>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}