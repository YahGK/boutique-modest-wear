import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, inputCls } from '../../components/admin/AdminFormField'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Carrier {
  id: number
  name: string
  code?: string
  phone?: string
  website?: string
  is_active: boolean
}

interface CarrierForm {
  name: string
  code: string
  phone: string
  website: string
}

const EMPTY_FORM: CarrierForm = { name: '', code: '', phone: '', website: '' }

export function AdminCarriers() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Carrier | null>(null)
  const [form, setForm] = useState<CarrierForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const { data, isLoading, isError, error } = useAdminList<Carrier>('/admin/shipping/carriers/')
  const carriers = unwrapList<Carrier>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setShowForm(true)
  }

  const openEdit = (c: Carrier) => {
    setEditing(c)
    setForm({
      name: c.name,
      code: c.code || '',
      phone: c.phone || '',
      website: c.website || '',
    })
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      if (editing) {
        await api.patch(`/admin/shipping/carriers/${editing.id}/`, form)
      } else {
        await api.post('/admin/shipping/carriers/', form)
      }
      setShowForm(false)
      setEditing(null)
      setForm(EMPTY_FORM)
      refresh()
    } catch (e: any) {
      const d = e?.response?.data
      let msg = 'Erreur'
      if (typeof d === 'string') msg = d
      else if (d?.detail) msg = d.detail
      else if (d && typeof d === 'object') {
        msg = Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' • ')
      }
      setFormError(msg)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (c: Carrier) => {
    if (!confirm(`Supprimer « ${c.name} » ?\n\nLes livraisons associées ne seront plus rattachées à ce transporteur.`)) return
    try {
      await api.delete(`/admin/shipping/carriers/${c.id}/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Impossible de supprimer ce transporteur')
    }
  }

  const toggleActive = async (id: number, current: boolean) => {
    try {
      await api.patch(`/admin/shipping/carriers/${id}/`, { is_active: !current })
      refresh()
    } catch (e: any) { alert(e?.response?.data?.detail || 'Erreur') }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader
        kicker="Logistique"
        title="Transporteurs"
        subtitle="Gérez les partenaires de livraison"
        action={
          <button onClick={openCreate} className="btn btn-gold btn-sm">+ Nouveau transporteur</button>
        }
      />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : carriers.length === 0 ? (
        <div className="store-empty">
          <h2>Aucun transporteur</h2>
          <p>Ajoutez votre premier partenaire de livraison.</p>
          <button onClick={openCreate} className="btn btn-gold btn-sm mt-4">+ Ajouter un transporteur</button>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Nom</th>
                <th className="text-left p-3 font-bold">Code</th>
                <th className="text-left p-3 font-bold">Téléphone</th>
                <th className="text-left p-3 font-bold">Site</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {carriers.map((c) => (
                <tr key={c.id} className="border-b border-line hover:bg-surface-alt transition-colors">
                  <td className="p-3 font-medium">{c.name}</td>
                  <td className="p-3 text-muted font-mono text-[11px]">{c.code || '—'}</td>
                  <td className="p-3 text-muted">{c.phone || '—'}</td>
                  <td className="p-3 text-muted text-[11px]">
                    {c.website ? (
                      <a href={c.website} target="_blank" rel="noreferrer" className="text-accent-dark hover:underline">
                        {c.website.replace(/^https?:\/\//, '').slice(0, 30)}
                      </a>
                    ) : '—'}
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => toggleActive(c.id, c.is_active)}
                      className={`inline-block px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
                        c.is_active ? 'bg-accent-soft text-accent-dark hover:bg-accent hover:text-paper' : 'bg-red-100 text-red-700 hover:bg-red-200'
                      }`}
                      title="Cliquer pour basculer"
                    >
                      {c.is_active ? 'Actif' : 'Désactivé'}
                    </button>
                  </td>
                  <td className="p-3 text-right space-x-1">
                    <button
                      onClick={() => openEdit(c)}
                      className="btn-icon"
                      title="Modifier"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => remove(c)}
                      className="btn-icon btn-icon-danger"
                      title="Supprimer"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                      </svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal
        open={showForm}
        onClose={() => { setShowForm(false); setEditing(null) }}
        title={editing ? `Modifier « ${editing.name} »` : 'Nouveau transporteur'}
        kicker="Logistique"
        footer={
          <>
            <button
              type="button"
              onClick={() => { setShowForm(false); setEditing(null) }}
              className="btn btn-outline btn-sm"
              disabled={saving}
            >
              Annuler
            </button>
            <button
              type="submit"
              form="carrier-form"
              className="btn btn-gold btn-sm"
              disabled={saving}
            >
              {saving ? 'Enregistrement…' : (editing ? 'Enregistrer' : 'Créer le transporteur')}
            </button>
          </>
        }
      >
        <form id="carrier-form" onSubmit={submit} className="space-y-5">
          {formError && (
            <div className="border border-red-300 bg-red-50 text-red-700 px-4 py-3 text-[12px]">
              {formError}
            </div>
          )}

          <AdminFormField label="Nom" required>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              placeholder="Ex. Djibouti Express"
              className={inputCls}
            />
          </AdminFormField>

          <div className="grid sm:grid-cols-2 gap-4">
            <AdminFormField label="Code">
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="Ex. DJEX"
                className={inputCls + ' font-mono uppercase'}
              />
            </AdminFormField>
            <AdminFormField label="Téléphone">
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+253 …"
                className={inputCls}
              />
            </AdminFormField>
          </div>

          <AdminFormField label="Site web" hint="URL complète (https://…)">
            <input
              type="url"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://…"
              className={inputCls}
            />
          </AdminFormField>
        </form>
      </AdminModal>
    </div>
  )
}