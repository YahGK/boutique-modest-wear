import { useState, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, inputCls, selectCls, textareaCls } from '../../components/admin/AdminFormField'

interface PaymentMethod {
  id: number
  name: string
  code: string
  logo_url: string | null
  description: string
  instructions: string
  payment_details: string
  legacy_method: string
  account_number: string
  account_name: string
  is_active: boolean
  display_order: number
}

interface FormState {
  name: string
  code: string
  legacy_method: string
  account_number: string
  account_name: string
  description: string
  instructions: string
  payment_details: string
  is_active: boolean
  display_order: number
}

const EMPTY_FORM: FormState = {
  name: '',
  code: '',
  legacy_method: 'mobile_money',
  account_number: '',
  account_name: '',
  description: '',
  instructions: '',
  payment_details: '',
  is_active: false,
  display_order: 0,
}

const LEGACY_OPTIONS = [
  { value: 'mobile_money', label: 'Mobile Money' },
  { value: 'virement', label: 'Virement bancaire' },
  { value: 'autre', label: 'Autre' },
]

function legacyLabel(v: string): string {
  return LEGACY_OPTIONS.find(o => o.value === v)?.label || v
}

export function AdminPaymentMethods() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<PaymentMethod | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PaymentMethod | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])

  const { data, isLoading, isError, error } = useQuery<PaymentMethod[]>({
    queryKey: ['admin-payment-methods'],
    queryFn: async () => {
      const { data } = await api.get('/admin/payments/payment-methods/')
      return data as PaymentMethod[]
    },
  })

  const methods = data || []
  const activeCount = methods.filter(m => m.is_active).length
  const inactiveCount = methods.length - activeCount

  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-payment-methods'] })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setLogoFile(null)
    setLogoPreview(null)
    setFormError(null)
    setShowForm(true)
  }

  const openEdit = (pm: PaymentMethod) => {
    setEditing(pm)
    setForm({
      name: pm.name,
      code: pm.code,
      legacy_method: pm.legacy_method,
      account_number: pm.account_number || '',
      account_name: pm.account_name || '',
      description: pm.description || '',
      instructions: pm.instructions || '',
      payment_details: pm.payment_details || '',
      is_active: pm.is_active,
      display_order: pm.display_order,
    })
    setLogoFile(null)
    setLogoPreview(pm.logo_url)
    setFormError(null)
    setShowForm(true)
  }

  const onLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    setLogoFile(f)
    setLogoPreview(URL.createObjectURL(f))
  }

  const clearLogo = () => {
    setLogoFile(null)
    setLogoPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const submit = async () => {
    setFormError(null)
    if (!form.name.trim()) { setFormError('Le nom est obligatoire.'); return }
    if (!form.code.trim()) { setFormError('Le code est obligatoire.'); return }

    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('name', form.name.trim())
      fd.append('code', form.code.trim().toLowerCase().replace(/\s+/g, '_'))
      fd.append('legacy_method', form.legacy_method)
      fd.append('account_number', form.account_number)
      fd.append('account_name', form.account_name)
      fd.append('description', form.description)
      fd.append('instructions', form.instructions)
      fd.append('payment_details', form.payment_details)
      fd.append('is_active', form.is_active ? 'true' : 'false')
      fd.append('display_order', String(form.display_order))
      if (logoFile) fd.append('logo', logoFile)

      if (editing) {
        await api.patch(`/admin/payments/payment-methods/${editing.id}/`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      } else {
        await api.post('/admin/payments/payment-methods/', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      }
      setShowForm(false)
      setEditing(null)
      setForm(EMPTY_FORM)
      setLogoFile(null)
      setLogoPreview(null)
      setToast({ type: 'success', message: editing ? 'Méthode mise à jour.' : 'Méthode créée.' })
      refresh()
    } catch (e: any) {
      const d = e?.response?.data
      let msg = 'Erreur'
      if (typeof d === 'string') msg = d
      else if (d?.detail) msg = d.detail
      else if (d && typeof d === 'object') {
        msg = Object.entries(d)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
          .join(' — ')
      }
      setFormError(msg)
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (pm: PaymentMethod) => {
    setTogglingId(pm.id)
    try {
      const res = await api.patch(`/admin/payments/payment-methods/${pm.id}/`, {
        is_active: !pm.is_active,
      })
      const nowActive = res?.data?.is_active ?? !pm.is_active
      setToast({
        type: 'success',
        message: nowActive ? `${pm.name} : méthode activée.` : `${pm.name} : méthode désactivée.`,
      })
      refresh()
    } catch (e: any) {
      setToast({ type: 'error', message: e?.response?.data?.detail || 'Erreur lors du changement de statut.' })
    } finally {
      setTogglingId(null)
    }
  }

  const doDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await api.delete(`/admin/payments/payment-methods/${deleteTarget.id}/`)
      const archived = res?.data?.archived === true
      setDeleteTarget(null)
      setToast({ type: 'success', message: archived ? 'Méthode archivée (utilisée dans des paiements).' : 'Méthode supprimée.' })
      refresh()
    } catch (e: any) {
      setToast({ type: 'error', message: e?.response?.data?.detail || 'Erreur' })
    } finally {
      setDeleting(false)
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} —{' '}
        {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      {toast && (
        <div
          className={`fixed top-4 right-4 z-[200] px-4 py-3 text-[13px] shadow-lg border max-w-[400px] ${
            toast.type === 'success'
              ? 'bg-green-50 border-green-300 text-green-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          {toast.message}
        </div>
      )}

      <AdminPageHeader
        kicker="Paiements"
        title="Méthodes de paiement"
        subtitle="Gérez les moyens de paiement manuels (Waafi, D-Money, CACBank, ...)"
        action={
          <button onClick={openCreate} className="btn btn-gold btn-sm">
            + Ajouter une méthode
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="border border-line bg-surface p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Total</div>
          <div className="font-display text-[28px] leading-none">{methods.length}</div>
        </div>
        <div className="border border-accent bg-accent-soft p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-1">Actives</div>
          <div className="font-display text-[28px] leading-none text-accent-dark">{activeCount}</div>
        </div>
        <div className="border border-line bg-surface p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Inactives</div>
          <div className="font-display text-[28px] leading-none">{inactiveCount}</div>
        </div>
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement...</div>
      ) : methods.length === 0 ? (
        <div className="store-empty">
          <h2>Aucune méthode de paiement</h2>
          <p>Ajoutez-en une pour que les clients puissent payer.</p>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto bg-surface">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold w-[60px]">Logo</th>
                <th className="text-left p-3 font-bold">Nom</th>
                <th className="text-left p-3 font-bold">Code</th>
                <th className="text-left p-3 font-bold">Type legacy</th>
                <th className="text-right p-3 font-bold">Ordre</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {methods.map(m => (
                <tr key={m.id} className="border-b border-line hover:bg-surface-alt/60 last:border-b-0">
                  <td className="p-3">
                    {m.logo_url ? (
                      <img
                        src={m.logo_url}
                        alt=""
                        className="w-10 h-10 object-contain border border-line bg-white p-1"
                      />
                    ) : (
                      <div className="w-10 h-10 border border-dashed border-line bg-surface-alt grid place-items-center text-[9px] text-muted">
                        —
                      </div>
                    )}
                  </td>
                  <td className="p-3">
                    <div className="font-medium">{m.name}</div>
                    {m.description && (
                      <div className="text-[10px] text-muted truncate max-w-[300px]">{m.description}</div>
                    )}
                  </td>
                  <td className="p-3">
                    <code className="text-[11px] bg-surface-alt px-1.5 py-0.5">{m.code}</code>
                  </td>
                  <td className="p-3 text-muted">{legacyLabel(m.legacy_method)}</td>
                  <td className="p-3 text-right">{m.display_order}</td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => toggleActive(m)}
                      className={`inline-block px-2 py-1 text-[10px] font-bold uppercase border transition-colors ${
                        m.is_active
                          ? 'bg-green-50 text-green-800 border-green-300 hover:bg-green-100'
                          : 'bg-red-50 text-red-700 border-red-300 hover:bg-red-100'
                      }`}
                      title={m.is_active ? 'Cliquer pour désactiver' : 'Cliquer pour activer'}
                    >
                      {m.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleActive(m)}
                        disabled={togglingId === m.id}
                        className={`btn btn-sm disabled:opacity-50 disabled:cursor-not-allowed ${
                          m.is_active
                            ? 'btn-outline text-amber-700 border-amber-300 hover:border-amber-700'
                            : 'btn-gold'
                        }`}
                        title={m.is_active ? 'Cliquer pour désactiver cette méthode' : 'Cliquer pour activer cette méthode'}
                      >
                        {togglingId === m.id ? '...' : (m.is_active ? 'Désactiver' : 'Activer')}
                      </button>
                      <button onClick={() => openEdit(m)} className="btn btn-outline btn-sm">
                        Modifier
                      </button>
                      <button
                        onClick={() => setDeleteTarget(m)}
                        className="btn btn-outline btn-sm text-red-600 border-red-200 hover:border-red-600"
                      >
                        Supprimer
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* FORM MODAL */}
      <AdminModal
        open={showForm}
        onClose={() => { setShowForm(false); setEditing(null); setLogoFile(null); setLogoPreview(null) }}
        title={editing ? `Modifier « ${editing.name} »` : 'Nouvelle méthode de paiement'}
        kicker="Méthodes de paiement"
        maxWidth="max-w-2xl"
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
            <button type="button" onClick={submit} className="btn btn-gold btn-sm" disabled={saving}>
              {saving ? 'Enregistrement...' : editing ? 'Enregistrer' : 'Créer'}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {formError && (
            <div className="border border-red-300 bg-red-50 text-red-700 px-4 py-3 text-[12px]">
              {formError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <AdminFormField label="Nom" required hint="Visible par le client">
              <input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Ex. Waafi"
                className={inputCls}
              />
            </AdminFormField>
            <AdminFormField label="Code unique" required hint="Identifiant technique (ex. waafi, cacbank)">
              <input
                value={form.code}
                onChange={e => setForm({ ...form, code: e.target.value })}
                placeholder="Ex. waafi"
                className={inputCls}
                disabled={!!editing}
              />
            </AdminFormField>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <AdminFormField label="Type legacy" hint="Compatibilité Payment.method">
              <select
                value={form.legacy_method}
                onChange={e => setForm({ ...form, legacy_method: e.target.value })}
                className={selectCls}
              >
                {LEGACY_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </AdminFormField>
            <AdminFormField label="Ordre d'affichage" hint="Plus petit = affiché en premier">
              <input
                type="number"
                min={0}
                max={999}
                value={form.display_order}
                onChange={e => setForm({ ...form, display_order: parseInt(e.target.value || '0', 10) })}
                className={inputCls}
              />
            </AdminFormField>
          </div>

          <AdminFormField label="Logo" hint="PNG / JPG / WEBP — affiché côté client">
            <div className="flex items-start gap-3">
              {logoPreview && (
                <div className="relative">
                  <img
                    src={logoPreview}
                    alt=""
                    className="w-16 h-16 object-contain border border-line bg-white p-1"
                  />
                  <button
                    type="button"
                    onClick={clearLogo}
                    className="absolute -top-1 -right-1 w-5 h-5 bg-red-600 text-white rounded-full text-[11px] leading-none grid place-items-center"
                  >
                    ×
                  </button>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={onLogoSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn btn-outline btn-sm"
              >
                {logoPreview ? 'Changer le logo' : 'Choisir un logo'}
              </button>
            </div>
          </AdminFormField>

          <AdminFormField label="Numéro / IBAN / Téléphone" hint="Affiché en grand au client sur la page paiement">
            <input
              value={form.account_number}
              onChange={e => setForm({ ...form, account_number: e.target.value })}
              placeholder="Ex. +253 77 123 456"
              className={inputCls}
            />
          </AdminFormField>

          <AdminFormField label="Nom du bénéficiaire" hint="Affiché à côté du numéro (obligatoire pour que le client sache à qui envoyer)">
            <input
              value={form.account_name}
              onChange={e => setForm({ ...form, account_name: e.target.value })}
              placeholder="Ex. Maison Modest"
              className={inputCls}
            />
          </AdminFormField>

          <AdminFormField label="Description" hint="Optionnel — visible côté admin">
            <textarea
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              rows={2}
              placeholder="Description interne..."
              className={textareaCls}
            />
          </AdminFormField>

          <AdminFormField
            label="Coordonnées de paiement (numéro commercial / IBAN)"
            hint="⚠️ Visible par le client après commande — où envoyer l'argent"
            required
          >
            <textarea
              value={form.payment_details}
              onChange={e => setForm({ ...form, payment_details: e.target.value })}
              rows={4}
              placeholder="Ex.&#10;Numéro : +253 77 XXX XXX&#10;Nom : Maison Modest"
              className={textareaCls}
            />
          </AdminFormField>

          <AdminFormField label="Instructions" hint="Étapes que le client doit suivre (optionnel)">
            <textarea
              value={form.instructions}
              onChange={e => setForm({ ...form, instructions: e.target.value })}
              rows={3}
              placeholder="Ex. 1. Ouvrez votre app Waafi. 2. Envoyez le montant au numéro ci-dessus. 3. Faites une capture d'écran."
              className={textareaCls}
            />
          </AdminFormField>

          {/* Preview client */}
          {(form.account_number || form.account_name || form.payment_details) && (
            <div className="border-2 border-accent bg-accent-soft p-4">
              <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-2">
                Aperçu client (visible sur la page paiement)
              </div>
              <div className="font-display text-[20px] text-ink mb-2">
                {form.name || 'Nom de la méthode'}
              </div>
              {form.account_number ? (
                <div className="border border-line bg-surface p-4">
                  <div className="text-[10px] uppercase tracking-[.16em] text-muted mb-1">Numéro / IBAN</div>
                  <div className="font-mono text-[18px] font-bold text-ink break-all">{form.account_number}</div>
                  {form.account_name && (
                    <div className="text-[13px] text-ink mt-2">
                      Bénéficiaire : <strong>{form.account_name}</strong>
                    </div>
                  )}
                </div>
              ) : form.account_name ? (
                <div className="text-[13px] text-ink">
                  Bénéficiaire : <strong>{form.account_name}</strong>
                  <div className="text-[11px] text-muted mt-1">⚠️ Ajoutez un numéro pour que le client puisse payer.</div>
                </div>
              ) : form.payment_details ? (
                <div className="text-[13px] text-ink whitespace-pre-wrap font-mono bg-surface border border-line p-3">
                  {form.payment_details}
                </div>
              ) : null}
            </div>
          )}

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={e => setForm({ ...form, is_active: e.target.checked })}
              className="accent-accent w-4 h-4"
            />
            <span className="text-[12px] font-medium text-ink">Active (visible par les clients)</span>
          </label>
        </div>
      </AdminModal>

      {/* DELETE MODAL */}
      <AdminModal
        open={!!deleteTarget}
        onClose={() => { if (!deleting) setDeleteTarget(null) }}
        title="Supprimer la méthode"
        kicker="Confirmation"
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
              className="btn btn-outline btn-sm"
            >
              Annuler
            </button>
            <button type="button" onClick={doDelete} disabled={deleting} className="btn btn-gold btn-sm">
              {deleting ? 'Suppression...' : 'Supprimer'}
            </button>
          </>
        }
      >
        {deleteTarget && (
          <div className="space-y-3 text-[13px]">
            <p>
              Supprimer la méthode <strong>{deleteTarget.name}</strong> ?
            </p>
            <p className="text-muted">
              Si des paiements existants l'utilisent, elle sera <strong>archivée</strong> (désactivée)
              au lieu d'être supprimée pour préserver l'historique.
            </p>
          </div>
        )}
      </AdminModal>
    </div>
  )
}
