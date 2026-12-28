import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { CheckoutStepper } from '../../components/checkout/CheckoutStepper'

interface OrderItem {
  id: number
  product_name: string
  product_image?: string | null
  variant_label: string
  quantity: number
  unit_price: string
  line_total: string
}

interface PaymentInfo {
  id: number
  method: string
  method_display: string
  amount: string
  note?: string
  payment_method?: number | null
  payment_method_name?: string | null
  payment_method_details?: string | null
  payment_method_instructions?: string | null
  payment_method_account_number?: string | null
  payment_method_account_name?: string | null
}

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
  items: OrderItem[]
  payment_info?: PaymentInfo | null
}

interface PaymentMethod {
  id: number
  name: string
  code: string
  logo_url?: string | null
  description?: string
  instructions?: string
  account_number?: string
  account_name?: string
  payment_details?: string
  legacy_method?: string
}

export function OrderPaymentPage() {
  const { number } = useParams<{ number: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [selectedMethodId, setSelectedMethodId] = useState<number | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [dragging, setDragging] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const { data: order, isLoading } = useQuery<Order>({
    queryKey: ['order', number],
    queryFn: async () => (await api.get(`/orders/${number}/`)).data,
    enabled: !!number,
  })

  const { data: methodsData } = useQuery<PaymentMethod[]>({
    queryKey: ['order-payment-methods', number],
    queryFn: async () => (await api.get(`/payments/orders/${number}/payment-methods/`)).data,
    enabled: !!number,
  })
  const methods: PaymentMethod[] = Array.isArray(methodsData) ? methodsData : []

  useEffect(() => {
    if (selectedMethodId !== null) return
    const fromOrder = order?.payment_info?.payment_method
    if (fromOrder) setSelectedMethodId(fromOrder)
    else if (methods.length > 0) setSelectedMethodId(methods[0].id)
  }, [order, methods, selectedMethodId])

  const selectedMethod = methods.find(m => m.id === selectedMethodId) || null

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      const combinedNote = [reference.trim(), note.trim()].filter(Boolean).join(' — ')
      form.append('note', combinedNote)
      return (await api.post(`/payments/orders/${number}/proofs/`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })).data
    },
    onSuccess: () => {
      setSuccessMsg('Votre preuve de paiement a été envoyée avec succès. Votre paiement est en attente de vérification par notre équipe.')
      setErrorMsg('')
      setNote('')
      setReference('')
      setSelectedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      qc.invalidateQueries({ queryKey: ['order', number] })
    },
    onError: (e: any) => {
      const d = e?.response?.data
      setErrorMsg(d?.detail || (typeof d === 'string' ? d : 'Erreur lors de l’envoi.'))
    },
  })

  if (isLoading) return <div className="shell py-16 md:py-20 text-center text-muted">Chargement...</div>
  if (!order) return <div className="shell py-16 md:py-20 text-center text-muted">Commande introuvable.</div>

  const canUpload = order.status === 'en_attente_paiement' || order.status === 'preuve_envoyee'
  const isAccepted = order.status === 'paiement_verifie' || ['en_preparation', 'expediee', 'livree'].includes(order.status)
  const isRefused = order.status === 'annulee' || order.status === 'remboursee'

  useEffect(() => {
    // Redirige vers verification si deja paye/refuse
    if (order && order.status !== 'en_attente_paiement' && order.status !== 'preuve_envoyee') {
      navigate(`/commande/${number}/verification`, { replace: true })
    }
  }, [order, number, navigate])

    const handleFile = (f: File | null) => {
    if (!f) { setSelectedFile(null); return }
    if (f.size > 10 * 1024 * 1024) {
      setErrorMsg('Le fichier dépasse 10 Mo.')
      return
    }
    setSelectedFile(f)
    setErrorMsg('')
  }

  const submit = async () => {
    setErrorMsg('')
    if (!selectedFile) { setErrorMsg('Veuillez sélectionner votre preuve de paiement.'); return }
    if (!selectedMethod) { setErrorMsg('Veuillez sélectionner une méthode de paiement.'); return }
    if (order.payment_info?.payment_method !== selectedMethod.id) {
      try {
        await api.patch(`/payments/orders/${number}/payment-method/`, {
          payment_method_code: selectedMethod.code,
        })
        qc.invalidateQueries({ queryKey: ['order', number] })
      } catch (e: any) {
        setErrorMsg(e?.response?.data?.detail || 'Erreur lors du changement de méthode.')
        return
      }
    }
    uploadMutation.mutate(selectedFile)
  }

  const itemCount = order.items.reduce((s, it) => s + it.quantity, 0)
  const methodNumber = selectedMethod?.account_number || order.payment_info?.payment_method_account_number || ''
  const methodBeneficiary = selectedMethod?.account_name || order.payment_info?.payment_method_account_name || ''
  const methodInstructions = selectedMethod?.instructions || order.payment_info?.payment_method_instructions || ''
  const methodDetails = selectedMethod?.payment_details || order.payment_info?.payment_method_details || ''

  return (
    <div className="shell py-8 md:py-12">
      <div className="text-muted text-[11px] mb-4">
        <Link to="/" className="border-b border-line">Accueil</Link>{' / '}
        <Link to="/panier" className="border-b border-line">Panier</Link>{' / '}
        <span className="text-ink font-medium">Paiement</span>
      </div>
      <CheckoutStepper current={order.status === 'en_attente_paiement' ? 'paiement' : 'verification'} />

      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-2">
            Paiement sécurisé · Étape finale
          </div>
          <h1 className="font-display font-medium text-[32px] md:text-[clamp(38px,4vw,52px)] leading-[1.05] tracking-[-.02em]">
            Finaliser votre <em className="italic text-accent">commande.</em>
          </h1>
          <div className="text-[11px] text-muted mt-3">
            Commande <strong className="text-ink">{order.number}</strong>{' · '}{fmtDate(order.created_at)}{' · '}
            <span className="uppercase tracking-wider">{order.status_display}</span>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 bg-accent-soft text-accent-dark px-4 py-2.5 text-[11px] font-medium whitespace-nowrap">
          ♢ Paiement manuel vérifié par notre équipe
        </div>
      </div>

      {successMsg && (
        <div className="border border-[#286849] bg-[#eef5ee] text-[#3d5c3d] p-4 text-[13px] mb-5">
          ✓ {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[13px] mb-5">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(310px,.85fr)] gap-6 md:gap-8 items-start">
        <div className="space-y-5">
          {!canUpload && isAccepted && (
            <div className="border border-[#286849] bg-[#eef5ee] text-[#3d5c3d] p-4 text-[13px]">
              ✓ Votre paiement a été vérifié. Votre commande passe en préparation.
            </div>
          )}
          {!canUpload && isRefused && (
            <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[13px]">
              <strong>Paiement refusé.</strong> Votre commande a été annulée.
              <div className="mt-2 text-[12px]">
                <Link to="/panier" className="underline">Voir mon panier</Link>{' · '}
                <Link to={`/compte/commandes/${order.number}`} className="underline">Voir la commande</Link>
              </div>
            </div>
          )}

          {canUpload && (
            <>
              <section className="store-panel relative border-l-4 border-l-[#C9A96E] bg-[#FEFCF7]">
                <div className="flex items-start gap-3 pb-4 border-b border-line mb-5">
                  <span className="w-8 h-8 border border-accent text-accent-dark grid place-items-center text-[11px] font-bold flex-shrink-0">01</span>
                  <div>
                    <h2 className="font-display text-[20px] leading-tight">Choisissez votre méthode</h2>
                    <p className="text-[11px] text-muted mt-1">Sélectionnez le moyen utilisé pour régler votre commande.</p>
                  </div>
                </div>

                {methods.length === 0 ? (
                  <div className="border border-red-300 bg-red-50 text-red-700 p-3 text-[12px]">
                    Aucune méthode de paiement active. Contactez l’administration.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {methods.map(m => {
                      const isSel = selectedMethodId === m.id
                      const initials = m.name.slice(0, 1).toUpperCase()
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedMethodId(m.id)}
                          className={`relative flex flex-col items-start gap-2.5 text-left border p-4 min-h-[126px] transition-all ${
                            isSel ? 'border-ink bg-[#f5f8f5] ring-1 ring-ink' : 'border-line bg-surface hover:border-accent'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="w-9 h-9 bg-accent-soft text-accent-dark grid place-items-center font-bold text-[12px]">
                              {initials}
                            </span>
                            <span className={`w-4 h-4 border rounded-full grid place-items-center ${isSel ? 'border-ink' : 'border-line'}`}>
                              {isSel && <span className="w-2 h-2 bg-ink rounded-full" />}
                            </span>
                          </div>
                          <div>
                            <div className="text-[13px] font-bold text-ink">{m.name}</div>
                            {m.description && <div className="text-[10px] text-muted mt-1">{m.description}</div>}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* Prominent method-info */}
                {selectedMethod && (methodNumber || methodDetails) && (
                  <div className="mt-5 border-2 border-accent bg-accent-soft p-5">
                    <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3 text-center">
                      Envoyez le montant à ce numéro
                    </div>
                    {methodNumber && (
                      <div className="text-center border border-line bg-white p-5">
                        <div className="text-[10px] uppercase tracking-[.16em] text-muted mb-2">Numéro commercial</div>
                        <div className="font-display text-[30px] md:text-[38px] font-medium leading-none break-all text-ink">
                          {methodNumber}
                        </div>
                      </div>
                    )}
                    {methodBeneficiary && (
                      <div className="text-center mt-4">
                        <div className="text-[10px] uppercase tracking-[.16em] text-muted mb-1">Bénéficiaire</div>
                        <div className="text-[18px] font-bold text-ink">{methodBeneficiary}</div>
                      </div>
                    )}
                    {!methodNumber && methodDetails && (
                      <pre className="whitespace-pre-wrap text-[13px] bg-white border border-line p-3 font-mono">{methodDetails}</pre>
                    )}
                    {methodInstructions && (
                      <div className="text-[12px] text-muted text-center mt-4 whitespace-pre-wrap">
                        {methodInstructions}
                      </div>
                    )}
                  </div>
                )}
              </section>

              <section className="store-panel">
                <div className="flex items-start gap-3 pb-4 border-b border-line mb-5">
                  <span className="w-8 h-8 border border-accent text-accent-dark grid place-items-center text-[11px] font-bold flex-shrink-0">02</span>
                  <div>
                    <h2 className="font-display text-[20px] leading-tight">Votre preuve de paiement</h2>
                    <p className="text-[11px] text-muted mt-1">Ajoutez le justificatif correspondant à cette commande.</p>
                  </div>
                </div>

                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={e => { e.preventDefault(); setDragging(true) }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={e => {
                    e.preventDefault()
                    setDragging(false)
                    const f = e.dataTransfer.files[0]
                    if (f) handleFile(f)
                  }}
                  className={`border border-dashed p-6 text-center cursor-pointer transition-all ${
                    dragging ? 'border-ink bg-[#f5f8f5]' : 'border-line bg-paper-warm hover:border-ink hover:bg-[#f5f8f5]'
                  }`}
                >
                  <div className="w-11 h-11 mx-auto mb-3 bg-accent-soft text-accent-dark grid place-items-center text-[20px]">↑</div>
                  <div className="font-bold text-[13px] text-ink">Déposez votre justificatif ici</div>
                  <div className="text-[11px] text-muted mt-1.5 leading-relaxed">
                    ou <strong className="text-ink">parcourez vos fichiers</strong>
                    <br />JPG, PNG, WEBP ou PDF · 10 Mo maximum
                  </div>
                  {selectedFile && (
                    <div className="text-[11px] text-[#286849] mt-3">
                      ✓ Fichier sélectionné : {selectedFile.name}
                    </div>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  className="hidden"
                  onChange={e => handleFile(e.target.files?.[0] || null)}
                />

                <div className="mt-5">
                  <label className="block text-[11px] font-bold mb-2">
                    Référence de transaction <span className="text-muted font-normal">(facultatif)</span>
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={e => setReference(e.target.value)}
                    placeholder="Ex. : TXN-845921"
                    className="input-clean w-full"
                  />
                </div>
                <div className="mt-4">
                  <label className="block text-[11px] font-bold mb-2">
                    Note complémentaire <span className="text-muted font-normal">(facultatif)</span>
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    placeholder="Une précision pour notre équipe..."
                    className="input-clean w-full"
                  />
                </div>

                <div className="text-[10px] text-muted leading-relaxed mt-3">
                  En envoyant votre justificatif, vous confirmez avoir effectué le paiement. Votre commande restera en attente jusqu’à la vérification manuelle par notre équipe.
                </div>

                <button
                  type="button"
                  onClick={submit}
                  disabled={uploadMutation.isPending || !selectedFile || !selectedMethod}
                  className="btn w-full mt-5 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {uploadMutation.isPending ? 'Envoi en cours...' : 'Envoyer ma preuve de paiement →'}
                </button>

                <div className="text-center text-[10px] text-muted mt-3">
                  ♢ Vos informations sont traitées de manière sécurisée
                </div>
              </section>

              <div className="flex gap-3 p-4 bg-[#f1f5f1] border border-[#e0e9e0] text-ink">
                <div className="text-[17px] text-[#286849]">✓</div>
                <div>
                  <strong className="text-[11px]">Comment ça se passe ensuite ?</strong>
                  <p className="text-[10px] text-muted mt-1 leading-relaxed">
                    Notre équipe vérifie votre justificatif. Vous recevrez une notification dès que votre paiement sera accepté ou si une information doit être corrigée.
                  </p>
                </div>
              </div>
            </>
          )}

          {!canUpload && (
            <div className="store-panel">
              <div className="text-[12px] text-muted">
                {isAccepted ? 'Paiement vérifié. Votre commande est en préparation.' :
                 isRefused ? 'Commande annulée. Rendez-vous sur votre panier pour repasser commande.' :
                 'Aucune action requise pour le moment.'}
              </div>
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-6">
          <div className="store-panel">
            <div className="p-5 border-b border-line">
              <h2 className="font-display text-[22px]">Votre commande</h2>
              <div className="text-[10px] text-muted mt-1">
                {itemCount} article{itemCount > 1 ? 's' : ''}
              </div>
            </div>
            {order.items.map(it => (
              <div key={it.id} className="flex gap-3 items-center p-4 border-b border-line last:border-b-0">
                {it.product_image ? (
                  <img src={it.product_image} alt="" className="w-[60px] h-[72px] object-cover bg-accent-soft flex-shrink-0" />
                ) : (
                  <div className="w-[60px] h-[72px] bg-accent-soft grid place-items-center text-[10px] text-muted flex-shrink-0">—</div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-[12px] font-bold text-ink leading-tight">{it.product_name}</div>
                  <div className="text-[10px] text-muted mt-1">{it.variant_label || '—'} · Qté {it.quantity}</div>
                </div>
                <div className="text-[11px] font-bold text-ink whitespace-nowrap">{fmtEUR(it.line_total)}</div>
              </div>
            ))}
            <div className="p-5 border-t border-line">
              <div className="summary-line">
                <span>Sous-total</span><span>{fmtEUR(order.subtotal)}</span>
              </div>
              <div className="summary-line">
                <span>Livraison</span><span>{fmtEUR(order.shipping_cost)}</span>
              </div>
              {Number(order.discount_total) > 0 && (
                <div className="summary-line text-[#64745c]">
                  <span>Réduction</span><span>− {fmtEUR(order.discount_total)}</span>
                </div>
              )}
              <div className="summary-line total">
                <span>Total à payer</span><strong>{fmtEUR(order.total)}</strong>
              </div>
            </div>
            <div className="bg-surface-alt p-4 text-[10px] text-muted leading-relaxed border-t border-line">
              Le montant affiché correspond aux prix enregistrés au moment de la commande.
            </div>
          </div>
          <Link to="/boutique" className="inline-flex items-center gap-2 mt-4 text-muted text-[10px] uppercase tracking-[.14em] hover:text-accent-dark transition-colors">
            ← Retour à la boutique
          </Link>
        </aside>
      </div>
    </div>
  )
}
