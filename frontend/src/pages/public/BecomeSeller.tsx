import { useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

export function BecomeSeller() {
  const [form, setForm] = useState({
    commercial_name: '',
    email: '',
    phone: '',
    city: '',
    country: 'Djibouti',
    address: '',
    manager_name: '',
    activity_description: '',
    terms_accepted: true,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await api.post('/seller-applications/', form)
      setSuccess(true)
    } catch (err: any) {
      const d = err?.response?.data
      let msg = "Erreur lors de l'envoi. Réessayez."
      if (typeof d === 'string') msg = d
      else if (d?.detail) msg = d.detail
      else if (d && typeof d === 'object') {
        msg = Object.entries(d).map(([k, v]) => `${k} : ${Array.isArray(v) ? v.join(', ') : v}`).join(' • ')
      }
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  if (success) {
    return (
      <main className="shell py-20 max-w-[560px] text-center">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
          — Candidature envoyée
        </div>
        <h1 className="font-display text-4xl mb-4">Merci !</h1>
        <p className="text-muted mb-8">
          Votre candidature a bien été reçue. Notre équipe vous contactera sous 48 h pour examiner votre dossier.
        </p>
        <Link to="/" className="btn">Retour à l'accueil</Link>
      </main>
    )
  }

  return (
    <main className="shell py-14 max-w-[720px]">
      <div className="mb-10">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
          — Rejoignez la maison
        </div>
        <h1 className="font-display font-normal text-[clamp(34px,4.5vw,56px)] leading-[1.05] tracking-[-.02em] mb-4">
          Devenir <em className="italic text-accent">vendeur.</em>
        </h1>
        <p className="text-muted max-w-[520px]">
          Vous créez des pièces élégantes et souhaitez les proposer sur Maison Modest ?
          Remplissez ce formulaire, nous revenons vers vous rapidement.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="store-panel space-y-5">
        <div>
          <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
            Nom de la marque *
          </label>
          <input
            name="commercial_name"
            value={form.commercial_name}
            onChange={handleChange}
            required
            className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Email *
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
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Téléphone *
            </label>
            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              required
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Ville *
            </label>
            <input
              name="city"
              value={form.city}
              onChange={handleChange}
              required
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Pays
            </label>
            <input
              name="country"
              value={form.country}
              onChange={handleChange}
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Nom du responsable
            </label>
            <input
              name="manager_name"
              value={form.manager_name}
              onChange={handleChange}
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Adresse
            </label>
            <input
              name="address"
              value={form.address}
              onChange={handleChange}
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
            Présentez votre activité
          </label>
          <textarea
            name="activity_description"
            value={form.activity_description}
            onChange={handleChange}
            rows={5}
            className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent"
          />
        </div>

        {error && (
          <div className="border border-red-300 bg-red-50 text-red-700 px-4 py-3 text-[12px]">
            {error}
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn">
          {submitting ? 'Envoi…' : 'Envoyer ma candidature'}
        </button>
      </form>
    </main>
  )
}