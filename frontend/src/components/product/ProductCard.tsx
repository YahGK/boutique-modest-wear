import { Link } from 'react-router-dom'
import type { Product, ThemeKey } from '../../lib/types'
import { FALLBACK_IMAGE_BY_THEME } from '../../lib/themeData'

interface Props {
  product: Product
  theme: ThemeKey
  onAdd?: (product: Product) => void
}

export function ProductCard({ product }: Props) {
  const image = product.main_image || FALLBACK_IMAGE_BY_THEME[product.theme as ThemeKey] || ''
  const hasPromo = product.promo_price !== null
  const tag = product.is_featured ? 'Sélection' : hasPromo ? 'Promo' : null
  const tagClass = product.is_featured
    ? 'bg-accent text-ink'
    : hasPromo
    ? 'bg-[#b91c1c] text-white'
    : 'bg-ink text-paper'

  return (
    <article className="product-card group">
      <div className="product-media">
        <Link to={`/produit/${product.slug}`}>
          <img src={image} alt={product.name} loading="lazy" />
        </Link>
        {tag && (
          <span
            className={`absolute top-3 left-3 px-2.5 py-1 text-[9px] font-bold tracking-[.15em] uppercase ${tagClass}`}
          >
            {tag}
          </span>
        )}
        <Link
          to={`/produit/${product.slug}`}
          className="absolute left-3 right-3 bottom-3 py-3 bg-paper text-ink text-[10px] font-bold tracking-[.16em] uppercase text-center opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all"
        >
          Voir le produit
        </Link>
      </div>
      <div className="product-info">
        <div className="text-[10px] tracking-[.14em] uppercase text-muted">
          {product.categories?.[0]?.name || product.theme_display} · {product.genre}
        </div>
        <h3 className="mt-1 font-display text-[20px] font-medium leading-[1.2]">
          <Link to={`/produit/${product.slug}`} className="hover:text-accent-dark transition-colors">
            {product.name}
          </Link>
        </h3>
        <div className="flex items-baseline gap-2 mt-1.5">
          <span className="text-[14px] font-bold text-ink">{product.effective_price} €</span>
          {hasPromo && (
            <span className="text-[12px] text-muted line-through">{product.base_price} €</span>
          )}
        </div>
      </div>
    </article>
  )
}