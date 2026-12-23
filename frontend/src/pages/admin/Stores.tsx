import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, inputCls, textareaCls } from '../../components/admin/AdminFormField'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Store {
  id: number
  name: string
  slug: string
  description?: string
  seller_name?: string
  seller?: { commercial_name?: string }
  is_active: boolean
  products_count?: number
  created_at?: string
}

interface StoreForm {
  name: string
  description: string
  is_active: boolean
}

const EMPTY_FORM: StoreForm = { name: '', description: '', is_active: true }

export function AdminStores() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Store | null>(null)
  const [form, setForm] = useState<StoreForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const { data, isLoading, isError, error } = useAdminList<Store>('/admin/stores/')
  const stores = unwrapList<Store>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const openEdit = (s: Store) => {
    setEditing(s)
    setForm({
      name: s.name,
      description: s.description || '',
      is_active: s.is_active,
    })
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setFormError(null)
    setSaving(true)
    try {
      await api.patch(`/admin/stores/${editing.id}/`, form)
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

  const toggle = async (s: Store) => {
    try {
      await api.post(`/admin/stores/${s.id}/toggle-active/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    }
  }

  const remove = async (s: Store) => {
    if (!confirm(`Supprimer définitivement « ${s.name} » ?\n\nSi la suppression échoue, la boutique sera désactivée à la place.`)) return
    try {
      await api.delete(`/admin/stores/${s.id}/`)
      refresh()
    } catch (e: any) {
      const status = e?.response?.status
      if (status === 405 || status === 400) {
        // Fallback : soft delete
        if (confirm('La suppression définitive n\'est pas autorisée.\nDésactiver la boutique à la place ?')) {
          try {
            await api.patch(`/admin/stores/${s.id}/`, { is_active: false })
            refresh()
          } catch (e2: any) {
            alert(e2?.response?.data?.detail || 'Erreur')
          }
        }
      } else {
        alert(e?.response?.data?.detail || 'Impossible de supprimer cette boutique')
      }
    }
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
      <AdminPageHeader kicker="Marketplace" title="Boutiques" subtitle="Toutes les boutiques vendeurs de la plateforme" />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : stores.length === 0 ? (
        <div className="store-empty"><h2>Aucune boutique</h2><p>Les boutiques apparaissent quand un vendeur active la sienne.</p></div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Nom</th>
                <th className="text-left p-3 font-bold">Slug</th>
                <th className="text-left p-3 font-bold">Vendeur</th>
                <th className="text-left p-3 font-bold">Produits</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {stores.map((s) => (
                <tr key={s.id} className="border-b border-line hover:bg-surface-alt transition-colors">
                  <td className="p-3 font-medium">
                    <div>{s.name}</div>
                    {s.description && (
                      <div className="text-[10px] text-muted mt-0.5 truncate max-w-[260px]">{s.description}</div>
                    )}
                  </td>
                  <td className="p-3 font-mono text-[11px] text-muted">{s.slug}</td>
                  <td className="p-3 text-muted">{s.seller?.commercial_name || s.seller_name || '—'}</td>
                  <td className="p-3">{s.products_count ?? '—'}</td>
                  <td className="p-3">
                    <button
                      onClick={() => toggle(s)}
                      className={`inline-block px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
                        s.is_active
                          ? 'bg-accent-soft text-accent-dark hover:bg-accent hover:text-paper'
                          : 'bg-red-100 text-red-700 hover:bg-red-200'
                      }`}
                      title="Cliquer pour basculer"
                    >
                      {s.is_active ? 'Active' : 'Désactivée'}
                    </button>
                  </td>
                  <td className="p-3 text-right space-x-1">
                    <Link
                      to={`/boutiques/${s.slug}`}
                      target="_blank"
                      className="btn-icon"
                      title="Voir la boutique"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </Link>
                    <button
                      onClick={() => openEdit(s)}
                      className="btn-icon"
                      title="Modifier"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => remove(s)}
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
        title={editing ? `Modifier « ${editing.name} »` : 'Modifier'}
        kicker="Boutique"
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
              form="store-form"
              className="btn btn-gold btn-sm"
              disabled={saving}
            >
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </>
        }
      >
        <form id="store-form" onSubmit={submit} className="space-y-5">
          {formError && (
            <div className="border border-red-300 bg-red-50 text-red-700 px-4 py-3 text-[12px]">
              {formError}
            </div>
          )}

          <AdminFormField label="Nom de la boutique" required>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              className={inputCls}
            />
          </AdminFormField>

          <AdminFormField label="Description" hint="Texte affiché sur la page publique de la boutique">
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={4}
              className={textareaCls}
            />
          </AdminFormField>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="accent-accent w-4 h-4"
            />
            <span className="text-[12px] font-medium text-ink">Boutique active</span>
          </label>
        </form>
      </AdminModal>
    </div>
  )
}