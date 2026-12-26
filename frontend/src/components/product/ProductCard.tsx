import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { Product, ThemeKey } from '../../lib/types'
import { FALLBACK_IMAGE_BY_THEME } from '../../lib/themeData'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'
import { useCart } from '../../hooks/useCart'

interface Props {
  product: Product
  theme: ThemeKey
  onAdd?: (product: Product) => void
}

interface Variant {
  id: number
  stock?: number
  is_active?: boolean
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

  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const { data: cart } = useCart()

  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const cartItems = (cart?.items || []) as Array<{ id: number; product_slug: string; quantity: number }>
  const inCartItem = cartItems.find((it) => it.product_slug === product.slug)
  const inCart = !!inCartItem

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2500)
  }

  const invalidateCart = () => {
    qc.invalidateQueries({
      predicate: (query) =>
        Array.isArray(query.queryKey) &&
        typeof query.queryKey[0] === 'string' &&
        query.queryKey[0].toLowerCase().startsWith('cart'),
    })
  }

  const resolveFirstVariant = async (): Promise<{ slug: string; variantId: number } | null> => {
    const { data } = await api.get(`/products/${product.slug}/`)
    const detail = data as { slug: string; variants?: Variant[] }
    const variants = (detail.variants || []).filter((v) => v.is_active !== false)
    const available = variants.filter((v) => (v.stock ?? 0) > 0)
    const usable = available.length > 0 ? available : variants
    if (usable.length === 0) return null
    return { slug: detail.slug || product.slug, variantId: usable[0].id }
  }

  const addOne = async () => {
    const v = await resolveFirstVariant()
    if (!v) throw new Error('Produit indisponible pour le moment.')
    await api.post('/cart/items/', {
      product_slug: v.slug,
      variant_id: v.variantId,
      quantity: 1,
      measurements: { mode: 'standard' },
    })
    invalidateCart()
  }

  const toggleAdd = async () => {
    if (!user) { navigate('/login'); return }
    setBusy(true)
    try {
      if (inCart && inCartItem) {
        await api.delete(`/cart/items/${inCartItem.id}/`)
        invalidateCart()
        showToast('Produit retiré du panier.')
      } else {
        await addOne()
        showToast('Produit ajouté au panier.')
      }
    } catch (e: any) {
      const d = e?.response?.data
      let msg = 'Erreur.'
      if (typeof d === 'string') msg = d
      else if (d?.detail) msg = d.detail
      else if (e?.message) msg = e.message
      else if (d && typeof d === 'object') {
        const first = Object.values(d)[0]
        if (Array.isArray(first)) msg = String(first[0])
      }
      showToast(msg)
    } finally {
      setBusy(false)
    }
  }

  const buyNow = async () => {
    if (!user) { navigate('/login'); return }
    setBusy(true)
    try {
      if (!inCart) {
        await addOne()
      }
      navigate('/checkout')
    } catch (e: any) {
      const d = e?.response?.data
      let msg = 'Erreur.'
      if (typeof d === 'string') msg = d
      else if (d?.detail) msg = d.detail
      else if (e?.message) msg = e.message
      showToast(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="product-card group">
      <div className="product-media">
        <Link to={`/produit/${product.slug}`}>
          <img src={image} alt={product.name} loading="lazy" />
        {product.seller_name && (
          <div className="mt-1 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {product.seller_logo && (
              <img src={product.seller_logo} alt={product.seller_name} className="w-4 h-4 rounded-full object-cover border border-line" />
            )}
            {product.seller_slug ? (
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate(`/boutiques/${product.seller_slug}`) }}
                className="text-[10px] text-muted hover:text-accent underline-offset-2 hover:underline truncate"
              >
                {product.seller_name}
              </button>
            ) : (
              <span className="text-[10px] text-muted truncate">{product.seller_name}</span>
            )}
          </div>
        )}
        </Link>
        {tag && (
          <span className={`absolute top-3 left-3 px-2.5 py-1 text-[9px] font-bold tracking-[.15em] uppercase ${tagClass}`}>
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
          <span className="text-[14px] font-bold text-ink">{product.effective_price} FDJ</span>
          {hasPromo && (
            <span className="text-[12px] text-muted line-through">{product.base_price} FDJ</span>
          )}
        </div>

        <div className="flex gap-2 mt-3">
          <button
            type="button"
            onClick={toggleAdd}
            disabled={busy}
            className={`flex-1 border text-[10px] font-bold tracking-[.14em] uppercase py-2.5 transition-colors disabled:opacity-40 ${
              inCart
                ? 'border-ink bg-ink text-paper hover:bg-red-600 hover:border-red-600'
                : 'border-ink text-ink hover:bg-ink hover:text-paper'
            }`}
          >
            {busy ? '...' : inCart ? 'Retirer' : 'Ajouter au panier'}
          </button>
          <button
            type="button"
            onClick={buyNow}
            disabled={busy}
            className="flex-1 bg-ink text-paper text-[10px] font-bold tracking-[.14em] uppercase py-2.5 hover:bg-accent hover:text-ink transition-colors disabled:opacity-40"
          >
            Acheter
          </button>
        </div>
        {toast && <div className="mt-2 text-[11px] text-accent-dark">{toast}</div>}
      </div>
    </article>
  )
}
