import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { Product, ThemeKey } from '../../lib/types'
import { FALLBACK_IMAGE_BY_THEME } from '../../lib/themeData'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'
import { useCart } from '../../hooks/useCart'
import { useWishlist, useAddToWishlist, useRemoveFromWishlist } from '../../hooks/useWishlist'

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
  const baseNum = parseFloat(product.base_price || '0')
  const promoNum = product.promo_price ? parseFloat(product.promo_price) : 0
  const discount = hasPromo && baseNum > 0 ? Math.round((1 - promoNum / baseNum) * 100) : 0

  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const { data: cart } = useCart()
  const { data: wishlist = [] } = useWishlist(!!user)
  const addWishlist = useAddToWishlist()
  const removeWishlist = useRemoveFromWishlist()

  const inWishlist = Array.isArray(wishlist) && wishlist.some((w) => w.product.slug === product.slug)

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
      predicate: (q) =>
        Array.isArray(q.queryKey) &&
        typeof q.queryKey[0] === 'string' &&
        q.queryKey[0].toLowerCase().startsWith('cart'),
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
    if (!v) throw new Error('Produit indisponible.')
    await api.post('/cart/items/', {
      product_slug: v.slug,
      variant_id: v.variantId,
      quantity: 1,
      measurements: { mode: 'standard' },
    })
    invalidateCart()
  }

  const toggleAdd = async () => {
    if (!user) {
      navigate('/login')
      return
    }
    setBusy(true)
    try {
      if (inCart && inCartItem) {
        await api.delete(`/cart/items/${inCartItem.id}/`)
        invalidateCart()
        showToast('Retiré du panier.')
      } else {
        await addOne()
        showToast('Ajouté au panier.')
      }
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

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user) {
      navigate('/login')
      return
    }
    if (inWishlist) removeWishlist.mutate(product.slug)
    else addWishlist.mutate(product.slug)
  }

  return (
    <article className="group bg-white rounded-2xl overflow-hidden border border-[#E5D5E5] hover:shadow-lg hover:border-[#6B2D7B]/40 transition-all flex flex-col">
      <Link to={`/produit/${product.slug}`} className="relative block aspect-[4/5] overflow-hidden bg-[#F5F0FA]">
        <img
          src={image}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
        />
        {discount > 0 && (
          <span className="absolute top-2.5 left-2.5 bg-[#FF3B5C] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
            -{discount}%
          </span>
        )}
        <button
          type="button"
          onClick={toggleWishlist}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white shadow grid place-items-center hover:scale-110 transition"
          aria-label={inWishlist ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        >
          <span className={`text-[16px] leading-none ${inWishlist ? 'text-[#FF3B5C]' : 'text-[#6B2D7B]'}`}>
            {inWishlist ? '♥' : '♡'}
          </span>
        </button>
      </Link>
      <div className="p-3 sm:p-4 flex flex-col flex-1">
        {product.rating_avg && product.rating_count > 0 && (
          <div className="flex items-center gap-1 text-[11px] mb-1.5">
            <span className="text-[#FFB800]">★</span>
            <span className="font-semibold text-[#1A0F1F]">{Number(product.rating_avg).toFixed(1)}</span>
            <span className="text-[#7A6B7D]">({product.rating_count})</span>
          </div>
        )}
        <Link to={`/produit/${product.slug}`} className="block">
          <h3 className="font-display text-[15px] sm:text-[17px] font-medium text-[#1A0F1F] leading-tight line-clamp-2 min-h-[42px]">
            {product.name}
          </h3>
        </Link>
        <div className="flex items-baseline gap-2 mt-1.5 flex-wrap">
          <span className="text-[15px] sm:text-[16px] font-bold text-[#6B2D7B]">
            {product.effective_price} FDJ
          </span>
          {hasPromo && (
            <span className="text-[11px] sm:text-[12px] text-[#7A6B7D] line-through">
              {product.base_price} FDJ
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={toggleAdd}
          disabled={busy}
          className={`w-full mt-3 py-2.5 rounded-xl text-[11px] sm:text-[12px] font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${
            inCart
              ? 'bg-[#1A0F1F] text-white hover:bg-[#FF3B5C]'
              : 'bg-[#6B2D7B] text-white hover:bg-[#4A1F58]'
          }`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.5L22 8H6" />
            <circle cx="10" cy="20" r="1" />
            <circle cx="18" cy="20" r="1" />
          </svg>
          {busy ? '...' : inCart ? 'Retirer' : 'Ajouter au panier'}
        </button>
        {toast && <div className="mt-2 text-[11px] text-[#6B2D7B] font-medium">{toast}</div>}
      </div>
    </article>
  )
}