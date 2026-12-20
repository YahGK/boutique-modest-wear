import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

interface Order {
  id: number
  number: string
  status: string
  status_display: string
  subtotal: string
  discount_total: string
  shipping_cost: string
  total: string
  created_at: string
  items: Array<{
    id: number
    product_name: string
    variant_label: string
    quantity: number
    line_total: string
  }>
}

export function OrderPaymentPage() {
  const { number } = useParams<{ number: string }>()
  const qc = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [note, setNote] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const { data: order, isLoading } = useQuery<Order>({
    queryKey: ['order', number],
    queryFn: async () => (await api.get(`/orders/${number}/`)).data,
    enabled: !!number,
  })

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      form.append('note', note)
      return (await api.post(`/payments/orders/${number}/proofs/`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })).data
    },
    onSuccess: () => {
      setSuccessMsg('Preuve envoyée. Votre commande est en attente de vérification.')
      setErrorMsg('')
      setNote('')
      qc.invalidateQueries({ queryKey: ['order', number] })
    },
    onError: (e: any) => {
      const d = e?.response?.data
      setErrorMsg(d?.detail || JSON.stringify(d) || 'Erreur lors de l’envoi.')
    },
  })

  if (isLoading) return <div className="shell py-16 md:py-20 text-center text-muted">Chargement...</div>
  if (!order) return <div className="shell py-16 md:py-20 text-center text-muted">Commande introuvable.</div>

  const needsProof = order.status === 'en_attente_paiement' || order.status === 'preuve_envoyee'

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    uploadMutation.mutate(f)
  }

  return (
    <div className="shell py-8 md:py-10 max-w-3xl">
      <div className="text-muted text-[10px] mb-3 md:mb-4">
        <Link to="/" className="border-b border-line">Accueil</Link> / Paiement
      </div>
      <div className="mb-5 md:mb-6">
        <div className="text-[9px] font-bold tracking-[.2em] uppercase text-accent mb-2">
          Paiement
        </div>
        <h1 className="font-display font-medium text-[28px] md:text-[clamp(34px,4vw,48px)] leading-[1.08]">
          Paiement de la <em className="text-accent">commande.</em>
        </h1>
        <p className="text-muted text-[12px] mt-2 md:mt-3">
          Commande <strong>{order.number}</strong> · {fmtDate(order.created_at)} ·{' '}
          <span className="uppercase tracking-wider text-[11px]">{order.status_display}</span>
        </p>
      </div>

      <div className="store-panel mb-5 md:mb-6">
        <h2>Récapitulatif</h2>
        {order.items.map((it) => (
          <div key={it.id} className="summary-line">
            <span className="text-[11px] md:text-xs">
              {it.quantity} × {it.product_name}{' '}
              <span className="text-muted">({it.variant_label})</span>
            </span>
            <span className="text-[11px] md:text-xs">{fmtEUR(it.line_total)}</span>
          </div>
        ))}
        <div className="summary-line">
          <span>Sous-total</span>
          <span>{fmtEUR(order.subtotal)}</span>
        </div>
        {Number(order.discount_total) > 0 && (
          <div className="summary-line text-[#64745c]">
            <span>Remise</span>
            <span>− {fmtEUR(order.discount_total)}</span>
          </div>
        )}
        <div className="summary-line">
          <span>Livraison</span>
          <span>{fmtEUR(order.shipping_cost)}</span>
        </div>
        <div className="summary-line total">
          <span>Total à payer</span>
          <strong>{fmtEUR(order.total)}</strong>
        </div>
      </div>

      {successMsg && (
        <div className="border border-[#64745c] bg-[#eef5ee] text-[#3d5c3d] p-4 text-sm mb-4">
          ✅ {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="border border-red-700 bg-red-50 text-red-800 p-4 text-sm mb-4">
          {errorMsg}
        </div>
      )}

      {needsProof ? (
        <div className="store-panel border-accent">
          <div className="mb-4">
            <div className="label-small text-accent">Preuve de paiement</div>
            <h2 className="text-lg md:text-xl">Téléverser votre justificatif</h2>
            <p className="text-[11px] md:text-xs text-muted mt-2">
              Envoyez une capture d'écran ou une photo du reçu (virement, mobile money...).
              Formats : JPG, PNG, WebP, PDF. Max 10 Mo.
            </p>
          </div>

          <div className="mb-4">
            <label className="label-small">Note (optionnel)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex : virement effectué le 19/12"
              className="input-clean w-full"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            className="hidden"
            onChange={handleFile}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="btn w-full"
          >
            {uploadMutation.isPending ? 'Envoi en cours...' : 'Choisir un fichier et envoyer'}
          </button>
        </div>
      ) : (
        <div className="store-panel text-center">
          <p className="text-sm text-muted">
            Cette commande est déjà en cours de traitement ({order.status_display}).
          </p>
        </div>
      )}

      <div className="mt-6 flex justify-between text-xs flex-wrap gap-3">
        <Link to="/" className="text-link">← Retour à la boutique</Link>
        <Link to="/panier" className="text-muted underline">Voir mon panier</Link>
      </div>
    </div>
  )
}