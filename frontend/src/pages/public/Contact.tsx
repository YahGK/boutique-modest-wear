import { useState } from 'react'
import api from '../../lib/api'

const FAQ = [
  { q: 'Quels sont les délais de livraison ?', a: 'Comptez 2 à 5 jours ouvrés selon votre localisation.' },
  { q: 'Comment fonctionne le paiement ?', a: 'Vous uploadez une preuve de paiement après commande. Notre équipe vérifie et valide sous 24 h.' },
  { q: 'Puis-je retourner un article ?', a: "Oui, sous 14 jours, si l'article est intact et dans son emballage d'origine." },
  { q: 'Comment suivre ma commande ?', a: 'Depuis votre espace client, rubrique "Mes commandes".' },
]

export function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [open, setOpen] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus(null)
    setSubmitting(true)
    try {
      await api.post('/contact/messages/', form)
      setStatus({ type: 'success', msg: 'Message envoyé. Nous vous répondrons dans les plus brefs délais.' })
      setForm({ name: '', email: '', subject: '', message: '' })
    } catch {
      setStatus({ type: 'error', msg: "Erreur lors de l'envoi. Réessayez." })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="shell py-14">
      <div className="mb-10">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
          — Nous contacter
        </div>
        <h1 className="font-display font-normal text-[clamp(34px,4.5vw,56px)] leading-[1.05] tracking-[-.02em]">
          Une <em className="italic text-accent">question ?</em>
        </h1>
      </div>

      <div className="grid lg:grid-cols-[1.2fr_1fr] gap-10">
        <form onSubmit={handleSubmit} className="store-panel space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                Nom *
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                required
                className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                E-mail *
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                required
                className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Sujet
            </label>
            <input
              name="subject"
              value={form.subject}
              onChange={handleChange}
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Message *
            </label>
            <textarea
              name="message"
              value={form.message}
              onChange={handleChange}
              rows={6}
              required
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
            />
          </div>

          {status && (
            <div
              className={`border px-4 py-3 text-[12px] ${
                status.type === 'success'
                  ? 'border-green-300 bg-green-50 text-green-700'
                  : 'border-red-300 bg-red-50 text-red-700'
              }`}
            >
              {status.msg}
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn">
            {submitting ? 'Envoi…' : 'Envoyer le message'}
          </button>
        </form>

        <div>
          <div className="text-[10px] font-bold tracking-[.2em] uppercase text-accent-dark mb-4">
            Questions fréquentes
          </div>
          <div className="border-t border-line">
            {FAQ.map((item, i) => (
              <div key={i} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => setOpen(open === i ? null : i)}
                  className="w-full flex items-center justify-between text-left py-4 text-[13px] font-medium hover:text-accent-dark transition-colors"
                >
                  <span>{item.q}</span>
                  <span className={`text-accent text-[16px] transition-transform ${open === i ? 'rotate-45' : ''}`}>
                    +
                  </span>
                </button>
                {open === i && (
                  <div className="pb-4 text-[12px] text-muted leading-[1.7]">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}