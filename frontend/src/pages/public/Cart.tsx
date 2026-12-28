import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  useCart,
  useUpdateCartItem,
  useDeleteCartItem,
  useValidateCoupon,
} from '../../hooks/useCart'
import { useAuthStore } from '../../stores/authStore'
import { CheckoutStepper } from '../../components/checkout/CheckoutStepper'

export function CartPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { data: cart, isLoading } = useCart()
  const updateItem = useUpdateCartItem()
  const deleteItem = useDeleteCartItem()
  const validateCoupon = useValidateCoupon()

  const [couponCode, setCouponCode] = useState('')
  const [couponResult, setCouponResult] = useState<{
    valid: boolean
    discount_amount?: string
    detail?: string
  } | null>(null)

  if (!user) {
    return (
      <div className="shell py-16 md:py-20 px-4 text-center">
      <CheckoutStepper current="panier" />
        <h1 className="font-display text-2xl md:text-3xl mb-3">Votre panier</h1>
        <p className="text-muted mb-6 text-sm">Connectez-vous pour voir votre panier.</p>
        <Link to="/login" className="btn">Se connecter</Link>
      </div>
    )
  }

  if (isLoading) {
    return <div className="shell py-16 md:py-20 text-center text-muted text-sm">
      <CheckoutStepper current="panier" />Chargement...</div>
  }

  const items = cart?.items ?? []
  const subtotal = Number(cart?.subtotal ?? 0)

  if (items.length === 0) {
    return (
      <div className="shell py-8 md:py-14">
      <CheckoutStepper current="panier" />
        <div className="text-muted text-[10px] mb-3 md:mb-4">
          <Link to="/" className="border-b border-line">Accueil</Link> / Panier
        </div>
        <div className="mb-5 md:mb-7">
          <div className="text-[9px] font-bold tracking-[.2em] uppercase text-accent mb-2">
            Votre sélection
          </div>
          <h1 className="font-display font-medium text-[28px] md:text-[clamp(34px,4vw,52px)] leading-[1.08]">
            Votre panier <em className="text-accent">est vide.</em>
          </h1>
        </div>
        <div className="store-empty">
          <h2>Votre prochaine pièce vous attend.</h2>
          <p>Parcourez nos collections et ajoutez vos coups de cœur.</p>
          <Link to="/" className="btn">Découvrir la boutique</Link>
        </div>
      </div>
    )
  }

  const handleCoupon = async () => {
    if (!couponCode.trim()) return
    try {
      const res = await validateCoupon.mutateAsync({
        code: couponCode.trim().toUpperCase(),
        subtotal,
      })
      setCouponResult(res)
    } catch (e: any) {
      const d = e?.response?.data
      setCouponResult({ valid: false, detail: d?.detail || 'Code invalide' })
    }
  }

  const discount = couponResult?.valid ? Number(couponResult.discount_amount ?? 0) : 0
  const total = Math.max(0, subtotal - discount)

  return (
    <div className="shell py-8 md:py-14">
      <CheckoutStepper current="panier" />
      <div className="text-muted text-[10px] mb-3 md:mb-4">
        <Link to="/" className="border-b border-line">Accueil</Link> / Panier
      </div>

      <div className="mb-5 md:mb-7">
        <div className="text-[9px] font-bold tracking-[.2em] uppercase text-accent mb-2">
          Votre sélection
        </div>
        <h1 className="font-display font-medium text-[28px] md:text-[clamp(34px,4vw,52px)] leading-[1.08]">
          Votre panier <em className="text-accent">Maison Modest.</em>
        </h1>
        <p className="text-muted text-[12px] mt-2 md:mt-3 max-w-[430px]">
          Vérifiez les articles, les tailles et les quantités avant de continuer.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(270px,.6fr)] gap-6 md:gap-10 lg:gap-12 items-start">
        <div>
          {items.map((item) => (
            <article key={item.id} className="cart-row">
              <Link to={`/produit/${item.product_slug}`} className="shrink-0">
                <div className="w-[72px] h-[92px] md:w-[90px] md:h-[112px] bg-accent-soft flex items-center justify-center text-mono text-[9px] uppercase tracking-wider text-muted">
                  {item.product_name.slice(0, 3)}
                </div>
              </Link>
              <div className="min-w-0">
                <h3 className="text-[16px] md:text-[18px]">
                  <Link to={`/produit/${item.product_slug}`}>{item.product_name}</Link>
                </h3>
                <p>{item.variant_label}</p>
                <p>{item.unit_price} FDJ l'unité</p>

                {item.measurements && Object.keys(item.measurements).length > 0 && (
                  <div className="mt-2 p-2 border border-line bg-paper-warm text-[10px]">
                    <span className="text-accent font-bold block mb-0.5 uppercase tracking-wider text-[9px]">
                      {item.measurements.mode === 'standard'
                        ? '📐 Taille standard'
                        : '📏 Mesures sur mesure'}
                    </span>
                    <span className="text-muted">
                      {item.measurements.mode === 'standard'
                        ? 'Taille sélectionnée'
                        : formatMeasurements(item.measurements as Record<string, unknown>)}
                    </span>
                  </div>
                )}

                <div className="cart-row-actions">
                  <button
                    onClick={() =>
                      updateItem.mutate({ id: item.id, quantity: Math.max(1, item.quantity - 1) })
                    }
                    disabled={item.quantity <= 1 || updateItem.isPending}
                    className="w-7 h-7 border border-line hover:bg-accent-soft disabled:opacity-30"
                  >
                    −
                  </button>
                  <strong className="min-w-[20px] text-center text-sm">{item.quantity}</strong>
                  <button
                    onClick={() =>
                      updateItem.mutate({ id: item.id, quantity: item.quantity + 1 })
                    }
                    disabled={updateItem.isPending}
                    className="w-7 h-7 border border-line hover:bg-accent-soft disabled:opacity-30"
                  >
                    +
                  </button>
                  <button
                    onClick={() => deleteItem.mutate(item.id)}
                    className="text-accent text-[10px] underline ml-1 md:ml-2"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
              <div className="cart-row-price hidden md:block">{item.line_total} FDJ</div>
            </article>
          ))}

          <p className="summary-note mt-4">
            Les frais de livraison éventuels seront indiqués à la validation.
          </p>
          <Link to="/" className="text-link">← Continuer mes achats</Link>
        </div>

        <aside className="store-panel lg:sticky lg:top-6">
          <h2>Récapitulatif</h2>

          <div className="mb-4">
            <label className="label-small">Code promo</label>
            <div className="flex">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="SOL5"
                className="input-clean flex-1 uppercase"
              />
              <button
                onClick={handleCoupon}
                disabled={validateCoupon.isPending}
                className="bg-[#28231f] text-white px-4 text-[10px] font-bold uppercase tracking-wider shrink-0"
              >
                {validateCoupon.isPending ? '...' : 'OK'}
              </button>
            </div>
            {couponResult && (
              <div className={`mt-2 text-[11px] ${
                couponResult.valid ? 'text-[#64745c]' : 'text-red-700'
              }`}>
                {couponResult.valid
                  ? `✓ Code appliqué · -${couponResult.discount_amount} FDJ`
                  : couponResult.detail || 'Code invalide'}
              </div>
            )}
          </div>

          <div className="summary-line">
            <span>
              Sous-total ({cart?.total_items ?? 0} article
              {cart?.total_items && cart.total_items > 1 ? 's' : ''})
            </span>
            <strong>{subtotal.toFixed(2)} FDJ</strong>
          </div>
          {discount > 0 && (
            <div className="summary-line text-[#64745c]">
              <span>Remise</span>
              <span>− {discount.toFixed(2)} FDJ</span>
            </div>
          )}
          <div className="summary-line">
            <span>Livraison</span>
            <span className="text-muted text-[11px]">À confirmer</span>
          </div>
          <div className="summary-line total">
            <span>Total estimé</span>
            <strong>{total.toFixed(2)} FDJ</strong>
          </div>

          <p className="summary-note">
            Montant indicatif, hors frais de livraison. Paiement par preuve manuelle.
          </p>

          <button
            onClick={() =>
              navigate('/checkout', {
                state: { coupon_code: couponResult?.valid ? couponCode.toUpperCase() : undefined },
              })
            }
            className="btn w-full"
          >
            Passer la commande <span>↗</span>
          </button>
        </aside>
      </div>
    </div>
  )
}

function formatMeasurements(m: Record<string, unknown>): string {
  if (!m) return ''
  const labels: Record<string, string> = {
    height_cm: 'Hauteur',
    chest_cm: 'Poitrine',
    waist_cm: 'Taille',
    hips_cm: 'Hanches',
    shoulder_width_cm: 'Épaules',
    sleeve_length_cm: 'Manche',
    child_age: 'Âge',
    child_height_cm: 'Taille enfant',
  }
  return Object.entries(m)
    .filter(([k, v]) => !['is_child', 'profile_name', 'mode'].includes(k) && v !== null && v !== '')
    .map(([k, v]) => `${labels[k] ?? k} : ${v}${k.includes('_cm') ? ' cm' : k === 'child_age' ? ' ans' : ''}`)
    .join(' · ')
}