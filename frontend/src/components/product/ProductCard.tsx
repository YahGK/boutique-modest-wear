import type { Product, ThemeKey } from '../../lib/types'
import { FALLBACK_IMAGE_BY_THEME } from '../../lib/themeData'

interface Props {
  product: Product
  theme: ThemeKey
  onAdd?: (product: Product) => void
}

export function ProductCard({ product, theme, onAdd }: Props) {
  const image = product.main_image || FALLBACK_IMAGE_BY_THEME[theme]
  const hasPromo = product.promo_price !== null
  const tag = product.is_featured ? 'Coup de c?ur' : hasPromo ? 'Promo' : null

  return (
    <article className="min-w-0 group">
      <div className="relative aspect-[3/4] bg-accent-soft overflow-hidden">
        <img
          src={image}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.045]"
        />
        {tag && (
          <span className="absolute top-3 left-3 px-2.5 py-1.5 bg-[#fffdf4] text-[#51483f] text-[8px] font-bold tracking-[.12em] uppercase">
            {tag}
          </span>
        )}
        <button
          className="absolute top-2.5 right-2.5 grid place-items-center w-[34px] h-[34px] rounded-full bg-[#fffdf0e8] hover:scale-110 transition"
          aria-label={`Ajouter ${product.name} aux favoris`}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
            <path d="M20.8 8.8c0 5.3-8.8 10.2-8.8 10.2S3.2 14.1 3.2 8.8A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.6Z" />
          </svg>
        </button>
        {onAdd && (
          <button
            className="absolute left-2.5 right-2.5 bottom-2.5 py-3 bg-[#fffdf2ef] text-[#2a2622] text-[9px] font-bold tracking-[.13em] uppercase opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition max-sm:opacity-100 max-sm:translate-y-0"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onAdd(product)
            }}
          >
            Ajouter au panier +
          </button>
        )}
      </div>
      <div className="pt-3.5 pb-0.5">
        <div className="text-muted text-[9px] tracking-[.12em] uppercase">
          {product.categories[0]?.name || product.theme_display}
        </div>
        <h3 className="mt-1 mb-1.5 font-display text-[19px] leading-[1.2] font-medium">
          {product.name}
        </h3>
        <div className="flex justify-between items-center gap-2.5">
          <div className="text-[12px] font-bold">
            {product.effective_price} ?
            {hasPromo && (
              <span className="ml-1.5 text-[10px] font-normal text-[#9b9389] line-through">
                {product.base_price} ?
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
