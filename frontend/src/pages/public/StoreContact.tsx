import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../../lib/api'

type StoreInfo = {
  id: number
  name: string
  slug: string
  logo?: string
  city?: string
  country?: string
  seller_name?: string
}

const FAQ = [
  {
    q: "Comment passer ma commande ?",
    a: "Ajoutez vos articles au panier, choisissez votre adresse et validez. Vous recevrez une confirmation par email.",
  },
  {
    q: "Quels sont les modes de paiement acceptés ?",
    a: "Chaque boutique propose ses propres moyens de paiement (mobile money, virement, espèces). Vous les verrez au moment de la commande.",
  },
  {
    q: "Combien de temps prend la livraison ?",
    a: "La livraison est assurée par la plateforme Modest Wear. Le délai dépend de votre adresse et est précisé au checkout.",
  },
  {
    q: "Puis-je retourner un article ?",
    a: "Oui, sous conditions. Contactez la boutique via ce formulaire en précisant votre numéro de commande.",
  },
  {
    q: "Comment suivre ma commande ?",
    a: "Connectez-vous à votre espace client. Chaque changement de statut vous notifie automatiquement.",
  },
  {
    q: "Puis-je commander auprès de plusieurs boutiques à la fois ?",
    a: "Oui. Votre panier peut contenir des articles de plusieurs boutiques : chaque boutique prépare et expédie ses propres articles.",
  },
]

export function StoreContact() {
  const { slug } = useParams()
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const storeQ = useQuery<StoreInfo>({
    queryKey: ['public-store', slug],
    queryFn: async () => (await api.get(`/stores/${slug}/`)).data,
    enabled: !!slug,
  })
  const store = storeQ.data

  const update = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setToast({ type: 'err', msg: 'Nom, email et message sont obligatoires.' })
      return
    }
    setBusy(true)
    try {
      await api.post('/contact/store-messages/', {
        store_slug: slug,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        subject: form.subject.trim() || 'Message depuis la boutique',
        message: form.message.trim(),
      })
      setToast({ type: 'ok', msg: 'Message envoyé. La boutique vous répondra rapidement.' })
      setForm({ name: '', email: '', phone: '', subject: '', message: '' })
    } catch (err: any) {
      setToast({ type: 'err', msg: err?.response?.data?.detail || "Erreur lors de l'envoi." })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="bg-[#faf7f2] min-h-screen pb-16">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 pt-6">
        <Link
          to={`/boutiques/${slug}`}
          className="text-[11px] font-semibold uppercase tracking-[.14em] text-[#8b8378] hover:text-[#1c1c1c] mb-4 inline-block"
        >
          ← Retour à la boutique
        </Link>

        <div className="mb-8">
          <div className="text-[10px] font-bold tracking-[.24em] uppercase text-[#9a752f] mb-2">
            Contact
          </div>
          <h1 className="font-display text-[30px] sm:text-[38px] text-[#1c1c1c] leading-tight">
            Contacter {store?.name || 'la boutique'}
          </h1>
          <p className="text-[13px] text-[#6b6359] mt-2 max-w-xl">
            Une question sur un produit, une commande ou la livraison ? Écrivez-nous et la boutique vous répondra rapidement.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={submit} className="lg:col-span-2 bg-white border border-[#ece5d9] rounded-lg p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8b8378] mb-1.5">
                  Nom complet *
                </label>
                <input
                  value={form.name}
                  onChange={(e) => update('name', e.target.value)}
                  required
                  className="w-full h-10 px-3 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[13px] outline-none focus:border-[#9a752f]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8b8378] mb-1.5">
                  Email *
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  required
                  className="w-full h-10 px-3 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[13px] outline-none focus:border-[#9a752f]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8b8378] mb-1.5">
                  Téléphone
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  className="w-full h-10 px-3 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[13px] outline-none focus:border-[#9a752f]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8b8378] mb-1.5">
                  Sujet
                </label>
                <input
                  value={form.subject}
                  onChange={(e) => update('subject', e.target.value)}
                  placeholder="Question produit, commande…"
                  className="w-full h-10 px-3 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[13px] outline-none focus:border-[#9a752f]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-[.14em] text-[#8b8378] mb-1.5">
                Message *
              </label>
              <textarea
                value={form.message}
                onChange={(e) => update('message', e.target.value)}
                rows={6}
                required
                className="w-full px-3 py-2 border border-[#e3ddd3] bg-[#faf7f2] rounded-md text-[13px] outline-none focus:border-[#9a752f]"
              />
            </div>
            {toast && (
              <div
                className={`p-3 rounded-md text-[12px] font-semibold ${
                  toast.type === 'ok'
                    ? 'bg-[#eaf4ee] text-[#1f6b43] border border-[#c5e1d0]'
                    : 'bg-[#fceeee] text-[#a33a3a] border border-[#efc7c7]'
                }`}
              >
                {toast.msg}
              </div>
            )}
            <div className="flex items-center justify-between gap-3 pt-2">
              <Link
                to="/contact"
                className="text-[11px] font-semibold text-[#8b8378] hover:text-[#1c1c1c] underline"
              >
                Réclamation sur une commande
              </Link>
              <button
                type="submit"
                disabled={busy}
                className="h-11 px-6 bg-[#1c1c1c] text-white text-[12px] font-bold uppercase tracking-[.14em] hover:bg-[#2f2f2f] disabled:opacity-50 transition"
              >
                {busy ? 'Envoi…' : 'Envoyer le message'}
              </button>
            </div>
          </form>

          <aside className="bg-white border border-[#ece5d9] rounded-lg p-6 h-fit">
            <h2 className="font-display text-[18px] text-[#1c1c1c] mb-4">Questions fréquentes</h2>
            {FAQ.map((f, i) => (
              <div key={i} className="border-b border-[#f0eae0] last:border-0">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full text-left py-3 flex items-start justify-between gap-3"
                >
                  <span className="text-[12px] font-semibold text-[#1c1c1c] leading-snug">{f.q}</span>
                  <span className="text-[#9a752f] text-[14px] leading-none shrink-0 mt-0.5">
                    {openFaq === i ? '−' : '+'}
                  </span>
                </button>
                {openFaq === i && (
                  <div className="pb-3 text-[12px] text-[#6b6359] leading-relaxed">{f.a}</div>
                )}
              </div>
            ))}
            <div className="mt-4 pt-4 border-t border-[#f0eae0]">
              <Link
                to="/contact"
                className="text-[11px] font-semibold text-[#9a752f] underline"
              >
                Signaler un problème sur une commande
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}

export default StoreContact