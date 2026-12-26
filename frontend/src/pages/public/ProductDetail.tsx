import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { useAddToCart } from '../../hooks/useCart'
import { useAuthStore } from '../../stores/authStore'
import { FALLBACK_IMAGE_BY_THEME } from '../../lib/themeData'
import type { ThemeKey, Product } from '../../lib/types'

interface ProductDetail extends Product {
  description: string
  sleeve: string
  requires_measurements: boolean
  is_child_size: boolean
  child_age_min: number | null
  child_age_max: number | null
  images: Array<{ id: number; image: string; alt_text: string; is_main: boolean }>
  variants: Array<{
    id: number
    size: { id: number; name: string; size_type: string }
    color: { id: number; name: string; hex_code: string }
    sku: string
    stock: number
    in_stock: boolean
    price_override: string | null
    effective_price: string
    is_active: boolean
  }>
  occasions: Array<{ id: number; name: string; slug: string }>
}

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const user = useAuthStore((s) => s.user)
  const qc = useQueryClient()

  const { data: product, isLoading, error } = useQuery<ProductDetail>({
    queryKey: ['product-detail', slug],
    queryFn: async () => (await api.get(`/products/${slug}/`)).data,
    enabled: !!slug,
  })

  const [mainImageIdx, setMainImageIdx] = useState(0)
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [measurementMode, setMeasurementMode] = useState<'standard' | 'custom'>('standard')
  const [isFavorite, setIsFavorite] = useState(false)
  const [measurements, setMeasurements] = useState<Record<string, string>>({
    height_cm: '', chest_cm: '', waist_cm: '', hips_cm: '',
    shoulder_width_cm: '', sleeve_length_cm: '',
    child_age: '', child_height_cm: '',
  })
  const [isChildMeasure, setIsChildMeasure] = useState(false)

  const addToCart = useAddToCart()
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const { data: wishlist } = useQuery<Array<{ id: number; product: { id: number } }>>({
    queryKey: ['wishlist'],
    queryFn: async () => (await api.get('/wishlist/')).data,
    enabled: !!user,
  })

  useEffect(() => {
    if (product && wishlist) {
      setIsFavorite(wishlist.some((w) => w.product.id === product.id))
    }
  }, [product?.id, wishlist])

  const toggleFavorite = useMutation({
    mutationFn: async () => {
      if (isFavorite) {
        await api.delete(`/wishlist/${product!.slug}/`)
      } else {
        await api.post('/wishlist/', { product_slug: product!.slug })
      }
    },
    onSuccess: () => {
      setIsFavorite(!isFavorite)
      qc.invalidateQueries({ queryKey: ['wishlist'] })
      qc.invalidateQueries({ queryKey: ['wishlist-header'] })
    },
  })

  useEffect(() => {
    if (product && !selectedVariantId) {
      const first = product.variants.find((v) => v.is_active && v.stock > 0)
      if (first) setSelectedVariantId(first.id)
    }
  }, [product, selectedVariantId])

  useEffect(() => {
    if (product?.is_child_size) setIsChildMeasure(true)
  }, [product?.is_child_size])

  useEffect(() => {
    if (product?.requires_measurements) {
      const hasRealSizes = product.variants.some((v) => v.size.size_type !== 'unique')
      setMeasurementMode(hasRealSizes ? 'standard' : 'custom')
    }
  }, [product?.id, product?.requires_measurements])

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3500)
      return () => clearTimeout(t)
    }
  }, [toast])

  if (isLoading) {
    return <div className="shell py-20 text-center text-muted text-sm">Chargement du produit…</div>
  }
  if (error || !product) {
    return (
      <div className="shell py-20 text-center px-4">
        <h1 className="font-display text-2xl md:text-3xl mb-3">Produit introuvable</h1>
        <Link to="/" className="text-link">Retour à l'accueil →</Link>
      </div>
    )
  }

  const images = product.images.length > 0
    ? product.images.map((i) => i.image)
    : [FALLBACK_IMAGE_BY_THEME[product.theme as ThemeKey] ?? '']

  const selectedVariant = product.variants.find((v) => v.id === selectedVariantId)
  const price = selectedVariant?.effective_price ?? product.effective_price
  const isPromo = product.promo_price !== null
  const totalStock = selectedVariant?.stock ?? 0

  const colorGroups = product.variants.reduce((acc, v) => {
    const key = `${v.color.id}-${v.color.name}`
    if (!acc[key]) acc[key] = { color: v.color, variants: [] }
    acc[key].variants.push(v)
    return acc
  }, {} as Record<string, { color: { id: number; name: string; hex_code: string }; variants: typeof product.variants }>)

  const colorList = Object.values(colorGroups)
  const hasColorSelection = colorList.length > 1

  const handleAddToCart = async () => {
    if (!selectedVariantId) {
      setToast({ kind: 'err', text: 'Sélectionnez une variante.' })
      return
    }
    if (!user) {
      setToast({ kind: 'err', text: 'Connectez-vous pour ajouter au panier.' })
      return
    }

    let measurementsPayload: Record<string, unknown> | undefined
    if (product.requires_measurements) {
      if (measurementMode === 'standard') {
        measurementsPayload = { mode: 'standard' }
      } else {
        if (isChildMeasure) {
          if (!measurements.child_age && !measurements.child_height_cm) {
            setToast({ kind: 'err', text: 'Pour un enfant : âge ou taille en cm requis.' })
            return
          }
          measurementsPayload = {
            mode: 'custom', is_child: true,
            child_age: measurements.child_age ? Number(measurements.child_age) : null,
            child_height_cm: measurements.child_height_cm ? Number(measurements.child_height_cm) : null,
          }
        } else {
          const required = ['height_cm', 'chest_cm', 'waist_cm']
          for (const r of required) {
            if (!measurements[r]) {
              setToast({ kind: 'err', text: `Mesure manquante : ${r.replace('_cm', '')}` })
              return
            }
          }
          measurementsPayload = {
            mode: 'custom', is_child: false,
            height_cm: Number(measurements.height_cm),
            chest_cm: Number(measurements.chest_cm),
            waist_cm: Number(measurements.waist_cm),
            hips_cm: measurements.hips_cm ? Number(measurements.hips_cm) : null,
            shoulder_width_cm: measurements.shoulder_width_cm ? Number(measurements.shoulder_width_cm) : null,
            sleeve_length_cm: measurements.sleeve_length_cm ? Number(measurements.sleeve_length_cm) : null,
          }
        }
      }
    }

    try {
      await addToCart.mutateAsync({
        product_slug: product.slug,
        variant_id: selectedVariantId,
        quantity,
        measurements: measurementsPayload,
      })
      setToast({
        kind: 'ok',
        text: `${quantity} × ${product.name} ajouté au panier${measurementMode === 'custom' ? ' (sur mesure)' : ''}`,
      })
      setQuantity(1)
      qc.invalidateQueries({ queryKey: ['cart-header'] })
    } catch (e: any) {
      const d = e?.response?.data
      const msg = d?.measurements?.[0] || d?.quantity?.[0] || d?.detail || 'Erreur'
      setToast({ kind: 'err', text: String(msg) })
    }
  }

  return (
    <main>
      <div className="shell pt-6 md:pt-14 pb-10 md:pb-10">
        {/* Breadcrumb */}
        <div className="text-muted text-[10px] mb-3 md:mb-4 tracking-[.08em] truncate">
          <Link to="/" className="border-b border-line">Accueil</Link> / {product.name}
        </div>

        {/* Detail layout — 1 col mobile, 2 col tablette+ */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_.95fr] gap-6 md:gap-10 lg:gap-[54px] items-start">
          {/* Gallery */}
          <div>
            <div className="aspect-[4/5] md:aspect-[4/5] bg-accent-soft overflow-hidden">
              <img src={images[mainImageIdx]} alt={product.name} className="w-full h-full object-cover" />
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-2 md:gap-2.5 mt-2 md:mt-2.5">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setMainImageIdx(i)}
                    className={`aspect-square overflow-hidden cursor-pointer transition ${
                      i === mainImageIdx ? 'outline-2 outline-accent' : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={`Vue ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Copy (sticky desktop) */}
          <div className="lg:sticky lg:top-6">
            <div className="text-accent text-[9px] font-bold tracking-[.2em] uppercase">
              {product.theme_display} · {product.genre}
            </div>
            <h1 className="mt-2 mb-2 md:mb-2.5 font-display font-medium text-[28px] md:text-[34px] lg:text-[clamp(34px,4vw,48px)] leading-[1.1]">
              {product.name}
            </h1>
          {product.seller_name && (
            <div className="mt-4 p-4 border border-line bg-[#FCFBF8] flex items-center gap-3">
              {product.seller_logo ? (
                <img src={product.seller_logo} alt={product.seller_name} className="w-12 h-12 rounded-full object-cover border border-line" />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#1B2B22] text-[#C9A96E] flex items-center justify-center text-[13px] font-bold">
                  {product.seller_name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[10px] uppercase tracking-[.14em] text-muted font-bold mb-0.5">Vendu par</div>
                <div className="text-[14px] font-semibold text-ink truncate">{product.seller_name}</div>
                {product.seller_slug && (
                  <Link to={`/boutiques/${product.seller_slug}`} className="text-[12px] text-accent-dark hover:underline">
                    Voir la boutique
                  </Link>
                )}
              </div>
            </div>
          )}

            <div className="text-[16px] md:text-[17px] font-bold my-3 md:my-4 flex items-baseline gap-2 flex-wrap">
              {price} FDJ
              {isPromo && (
                <span className="text-muted font-normal line-through text-sm">
                  {product.base_price} FDJ
                </span>
              )}
            </div>

            {product.description && (
              <p className="text-muted text-[12px] leading-[1.9] pb-5 md:pb-6 border-b border-line">
                {product.description}
              </p>
            )}

            {/* Color selector */}
            {hasColorSelection && selectedVariant && (
              <div className="mt-5">
                <label className="label-small">Couleur</label>
                <div className="flex gap-2.5 flex-wrap">
                  {colorList.map((g) => {
                    const hasStock = g.variants.some((v) => v.stock > 0 && v.is_active)
                    const isSelected = selectedVariant.color.id === g.color.id
                    return (
                      <button
                        key={g.color.id}
                        type="button"
                        onClick={() => {
                          const firstWithStock = g.variants.find((v) => v.stock > 0 && v.is_active)
                          if (firstWithStock) setSelectedVariantId(firstWithStock.id)
                          else setSelectedVariantId(g.variants[0].id)
                        }}
                        disabled={!hasStock}
                        className={`detail-color ${isSelected ? 'selected' : ''}`}
                        style={{ background: g.color.hex_code || '#000' }}
                        title={g.color.name}
                        aria-label={g.color.name}
                      />
                    )
                  })}
                </div>
              </div>
            )}

            {/* Size selector */}
            {selectedVariant && measurementMode !== 'custom' && (
              <div className="mt-5">
                <label className="label-small">Choisir une taille</label>
                <select
                  value={selectedVariantId ?? ''}
                  onChange={(e) => setSelectedVariantId(Number(e.target.value))}
                  className="input-clean w-full"
                >
                  {product.variants
                    .filter((v) => v.color.id === selectedVariant.color.id)
                    .map((v) => (
                      <option key={v.id} value={v.id} disabled={v.stock === 0 || !v.is_active}>
                        {v.size.name} {v.stock === 0 ? '— rupture' : `— ${v.stock} en stock`}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Stock */}
            <div className={`mt-3 text-[11px] tracking-[.1em] uppercase ${
              totalStock > 0 ? 'text-[#64745c]' : 'text-red-700'
            }`}>
              {totalStock > 0
                ? totalStock <= 3
                  ? `⚠ Seulement ${totalStock} en stock`
                  : `✓ En stock`
                : '✗ Rupture'}
            </div>

            {/* Measurements toggle */}
            {product.requires_measurements && (
              <div className="mt-5 p-4 md:p-5 border border-accent bg-paper-warm">
                <div className="label-small text-accent">Personnalisation</div>
                <h3 className="font-display text-lg md:text-xl mb-1">Taille ou sur mesure</h3>
                <p className="text-[11px] text-muted mb-3">
                  Choisissez une taille standard OU entrez vos mesures.
                </p>
                <div className="flex border border-line mb-4 bg-surface">
                  <button
                    type="button"
                    onClick={() => setMeasurementMode('standard')}
                    className={`flex-1 py-2.5 text-[10px] font-bold tracking-[.14em] uppercase ${
                      measurementMode === 'standard' ? 'bg-[#28231f] text-white' : ''
                    }`}
                  >
                    Taille standard
                  </button>
                  <button
                    type="button"
                    onClick={() => setMeasurementMode('custom')}
                    className={`flex-1 py-2.5 text-[10px] font-bold tracking-[.14em] uppercase ${
                      measurementMode === 'custom' ? 'bg-[#28231f] text-white' : ''
                    }`}
                  >
                    Sur mesure
                  </button>
                </div>

                {measurementMode === 'custom' && (
                  <>
                    {product.is_child_size && (
                      <div className="flex border border-line mb-4 bg-surface">
                        <button
                          type="button"
                          onClick={() => setIsChildMeasure(false)}
                          className={`flex-1 py-2 text-[10px] font-bold tracking-[.14em] uppercase ${
                            !isChildMeasure ? 'bg-[#28231f] text-white' : ''
                          }`}
                        >
                          Adulte
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsChildMeasure(true)}
                          className={`flex-1 py-2 text-[10px] font-bold tracking-[.14em] uppercase ${
                            isChildMeasure ? 'bg-[#28231f] text-white' : ''
                          }`}
                        >
                          Enfant
                        </button>
                      </div>
                    )}

                    {isChildMeasure ? (
                      <div className="grid grid-cols-2 gap-2 md:gap-3">
                        <Field label="Âge (ans)" value={measurements.child_age}
                          onChange={(v) => setMeasurements({ ...measurements, child_age: v })}
                          placeholder="8" type="number" required />
                        <Field label="Taille (cm)" value={measurements.child_height_cm}
                          onChange={(v) => setMeasurements({ ...measurements, child_height_cm: v })}
                          placeholder="130" type="number" />
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3">
                        <Field label="Hauteur totale" value={measurements.height_cm}
                          onChange={(v) => setMeasurements({ ...measurements, height_cm: v })}
                          placeholder="170" type="number" required />
                        <Field label="Tour de poitrine" value={measurements.chest_cm}
                          onChange={(v) => setMeasurements({ ...measurements, chest_cm: v })}
                          placeholder="90" type="number" required />
                        <Field label="Tour de taille" value={measurements.waist_cm}
                          onChange={(v) => setMeasurements({ ...measurements, waist_cm: v })}
                          placeholder="72" type="number" required />
                        <Field label="Tour de hanches" value={measurements.hips_cm}
                          onChange={(v) => setMeasurements({ ...measurements, hips_cm: v })}
                          placeholder="98" type="number" />
                        <Field label="Largeur épaules" value={measurements.shoulder_width_cm}
                          onChange={(v) => setMeasurements({ ...measurements, shoulder_width_cm: v })}
                          placeholder="38" type="number" />
                        <Field label="Longueur manche" value={measurements.sleeve_length_cm}
                          onChange={(v) => setMeasurements({ ...measurements, sleeve_length_cm: v })}
                          placeholder="58" type="number" />
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Quantity + Actions */}
            <div className="mt-6">
              <div className="flex items-center gap-3 md:gap-4 flex-wrap">
                <div className="quantity-control">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                  >
                    −
                  </button>
                  <span>{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(totalStock || 99, q + 1))}
                    disabled={quantity >= totalStock}
                  >
                    +
                  </button>
                </div>
                <span className="text-[10px] text-muted tracking-[.1em] uppercase">
                  Max {totalStock}
                </span>
              </div>

              <div className="flex gap-2.5 items-center mt-4">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={addToCart.isPending || totalStock === 0}
                  className="btn flex-1"
                >
                  {addToCart.isPending ? 'Ajout...' : 'Ajouter au panier'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      setToast({ kind: 'err', text: 'Connectez-vous pour ajouter aux favoris.' })
                      return
                    }
                    toggleFavorite.mutate()
                  }}
                  disabled={toggleFavorite.isPending}
                  className="w-[46px] h-[46px] border border-[#28231f] flex items-center justify-center text-xl hover:bg-[#28231f] hover:text-white transition shrink-0"
                  title={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                >
                  {isFavorite ? '♥' : '♡'}
                </button>
              </div>

              {!user && (
                <p className="text-center text-xs text-muted mt-3">
                  <Link to="/login" className="text-link">Connectez-vous</Link> pour ajouter au panier
                </p>
              )}

              <p className="summary-note mt-4">
                Paiement par preuve manuelle. Livraison offerte dès 10 000 FDJ.
              </p>

              <div className="mt-6">
                <Link to="/" className="text-link">← Continuer mes achats</Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div
          className={`fixed bottom-6 right-4 left-4 md:left-auto md:right-6 z-[100] px-5 py-3 text-sm font-medium shadow-lg border text-center md:text-left ${
            toast.kind === 'ok'
              ? 'bg-[#25231f] text-white border-[#25231f]'
              : 'bg-red-50 text-red-800 border-red-300'
          }`}
        >
          {toast.text}
        </div>
      )}
    </main>
  )
}

function Field({
  label, value, onChange, placeholder, type = 'text', required,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
  required?: boolean
}) {
  return (
    <div>
      <label className="label-small">
        {label} {required && <span className="text-accent">*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input-clean w-full"
      />
    </div>
  )
}