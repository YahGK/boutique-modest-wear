import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, inputCls, selectCls } from '../../components/admin/AdminFormField'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Coupon {
  id: number
  code: string
  discount_type?: string
  discount_value?: string
  min_purchase?: string
  is_active: boolean
  usage_count?: number
  max_uses?: number
}

interface CouponForm {
  code: string
  discount_type: string
  discount_value: string
  min_purchase: string
  max_uses: string
}

const EMPTY_FORM: CouponForm = {
  code: '',
  discount_type: 'percent',
  discount_value: '',
  min_purchase: '',
  max_uses: '',
}

export function AdminPromotions() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Coupon | null>(null)
  const [form, setForm] = useState<CouponForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const { data, isLoading, isError, error } = useAdminList<Coupon>('/admin/coupons/')
  const coupons = unwrapList<Coupon>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setShowForm(true)
  }

  const openEdit = (c: Coupon) => {
    setEditing(c)
    setForm({
      code: c.code,
      discount_type: c.discount_type || 'percent',
      discount_value: c.discount_value || '',
      min_purchase: c.min_purchase || '',
      max_uses: c.max_uses ? String(c.max_uses) : '',
    })
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      const payload: any = {
        code: form.code.trim().toUpperCase(),
        discount_type: form.discount_type,
        discount_value: form.discount_value,
        min_purchase: form.min_purchase || null,
      }
      if (form.max_uses) payload.max_uses = Number(form.max_uses)
      if (editing) {
        await api.patch(`/admin/coupons/${editing.id}/`, payload)
      } else {
        await api.post('/admin/coupons/', payload)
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

  const remove = async (c: Coupon) => {
    if (!confirm(`Supprimer le code promo « ${c.code} » ?\n\nLes commandes futures ne pourront plus l'utiliser.`)) return
    try {
      await api.delete(`/admin/coupons/${c.id}/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Impossible de supprimer ce code')
    }
  }

  const toggle = async (id: number, active: boolean) => {
    try {
      await api.patch(`/admin/coupons/${id}/`, { is_active: !active })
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
        kicker="Marketing"
        title="Promotions"
        subtitle="Codes promo et réductions actives"
        action={
          <button onClick={openCreate} className="btn btn-gold btn-sm">+ Nouveau code</button>
        }
      />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : coupons.length === 0 ? (
        <div className="store-empty">
          <h2>Aucun code promo</h2>
          <p>Créez votre premier code de réduction.</p>
          <button onClick={openCreate} className="btn btn-gold btn-sm mt-4">+ Créer un code</button>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Code</th>
                <th className="text-left p-3 font-bold">Type</th>
                <th className="text-left p-3 font-bold">Valeur</th>
                <th className="text-left p-3 font-bold">Utilisations</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id} className="border-b border-line hover:bg-surface-alt transition-colors">
                  <td className="p-3 font-mono font-bold text-accent-dark">{c.code}</td>
                  <td className="p-3 text-muted">{c.discount_type === 'fixed' ? 'Montant fixe' : 'Pourcentage'}</td>
                  <td className="p-3 font-bold">{c.discount_value}{c.discount_type === 'percent' ? ' %' : ' FDJ'}</td>
                  <td className="p-3 text-muted">{c.usage_count ?? 0}{c.max_uses ? ` / ${c.max_uses}` : ''}</td>
                  <td className="p-3">
                    <button
                      onClick={() => toggle(c.id, c.is_active)}
                      className={`inline-block px-2 py-1 text-[10px] font-bold uppercase transition-colors ${
                        c.is_active ? 'bg-accent-soft text-accent-dark hover:bg-accent hover:text-paper' : 'bg-surface-alt text-muted hover:bg-line'
                      }`}
                      title="Cliquer pour basculer"
                    >
                      {c.is_active ? 'Actif' : 'Inactif'}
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
        title={editing ? `Modifier « ${editing.code} »` : 'Nouveau code promo'}
        kicker="Marketing"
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
              form="coupon-form"
              className="btn btn-gold btn-sm"
              disabled={saving}
            >
              {saving ? 'Enregistrement…' : (editing ? 'Enregistrer' : 'Créer le code')}
            </button>
          </>
        }
      >
        <form id="coupon-form" onSubmit={submit} className="space-y-5">
          {formError && (
            <div className="border border-red-300 bg-red-50 text-red-700 px-4 py-3 text-[12px]">
              {formError}
            </div>
          )}

          <AdminFormField label="Code" required hint="Sera automatiquement mis en majuscules">
            <input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              required
              placeholder="Ex. SOL5"
              className={inputCls + ' font-mono uppercase tracking-wider'}
            />
          </AdminFormField>

          <div className="grid sm:grid-cols-2 gap-4">
            <AdminFormField label="Type de remise">
              <select
                value={form.discount_type}
                onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                className={selectCls}
              >
                <option value="percent">Pourcentage (%)</option>
                <option value="fixed">Montant fixe (FDJ)</option>
              </select>
            </AdminFormField>
            <AdminFormField label="Valeur" required>
              <input
                type="number"
                step="0.01"
                value={form.discount_value}
                onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                required
                placeholder={form.discount_type === 'percent' ? '10' : '500'}
                className={inputCls}
              />
            </AdminFormField>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <AdminFormField label="Achat minimum (FDJ)" hint="Vide = pas de minimum">
              <input
                type="number"
                step="0.01"
                value={form.min_purchase}
                onChange={(e) => setForm({ ...form, min_purchase: e.target.value })}
                placeholder="0.00"
                className={inputCls}
              />
            </AdminFormField>
            <AdminFormField label="Nombre max d'utilisations" hint="Vide = illimité">
              <input
                type="number"
                value={form.max_uses}
                onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                placeholder="100"
                className={inputCls}
              />
            </AdminFormField>
          </div>
        </form>
      </AdminModal>
    </div>
  )
}