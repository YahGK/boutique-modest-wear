import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'

interface FinanceSettings {
  default_commission_rate?: string
  currency?: string
  platform_name?: string
  support_email?: string
  payout_min_amount?: string
}

export function AdminSettings() {
  const qc = useQueryClient()
  const [form, setForm] = useState<FinanceSettings>({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const { data, isLoading, isError, error } = useQuery<FinanceSettings>({
    queryKey: ['admin-settings'],
    queryFn: async () => (await api.get('/admin/finance/settings/')).data,
  })

  useEffect(() => { if (data) setForm(data) }, [data])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true); setSaved(false)
    try {
      await api.patch('/admin/finance/settings/', form)
      qc.invalidateQueries({ queryKey: ['admin-settings'] })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    } finally { setSaving(false) }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  if (isLoading) return <div className="py-10 text-muted">Chargement…</div>

  return (
    <div>
      <AdminPageHeader kicker="Configuration" title="Paramètres" subtitle="Réglages généraux et financiers de la plateforme" />

      <form onSubmit={save} className="store-panel max-w-[560px] space-y-5">
        <div>
          <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
            Nom de la plateforme
          </label>
          <input value={form.platform_name || ''}
            onChange={(e) => setForm({ ...form, platform_name: e.target.value })}
            placeholder="Maison Modest"
            className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent" />
        </div>

        <div>
          <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
            Email de support
          </label>
          <input type="email" value={form.support_email || ''}
            onChange={(e) => setForm({ ...form, support_email: e.target.value })}
            placeholder="support@maison-modest.com"
            className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent" />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Commission par défaut (%)
            </label>
            <input type="number" step="0.01" value={form.default_commission_rate || '0.10'}
              onChange={(e) => setForm({ ...form, default_commission_rate: e.target.value })}
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent" />
          </div>
          <div>
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Devise
            </label>
            <input value={form.currency || 'FDJ'}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent" />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
            Montant minimum de versement (FDJ)
          </label>
          <input type="number" step="0.01" value={form.payout_min_amount || ''}
            onChange={(e) => setForm({ ...form, payout_min_amount: e.target.value })}
            className="w-full border border-line bg-surface px-3 py-2 text-[13px] outline-none focus:border-accent" />
        </div>

        {saved && (
          <div className="border border-green-300 bg-green-50 text-green-700 px-4 py-3 text-[12px]">
            ✅ Paramètres enregistrés
          </div>
        )}

        <button type="submit" disabled={saving} className="btn btn-gold btn-sm">
          {saving ? 'Enregistrement…' : 'Enregistrer les paramètres'}
        </button>
      </form>
    </div>
  )
}