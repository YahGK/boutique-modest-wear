import { useState, useMemo } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import api from '../../lib/api'

interface PaymentMethod {
  id: number
  name: string
  code: string
  logo_url: string | null
  store_slug: string | null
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
  is_active: true,
  display_order: 0,
}

const ICON_PAYMENT = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <line x1="2" y1="10" x2="22" y2="10" />
  </svg>
)

export function SellerPaymentMethods() {
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<PaymentMethod | null>(null)
  const [search, setSearch] = useState('')

  const { data: methods = [], isLoading } = useQuery<PaymentMethod[]>({
    queryKey: ['seller-payment-methods'],
    queryFn: async () => (await api.get('/seller/payments/methods/')).data,
  })

  const filtered = useMemo(() => {
    if (!search.trim()) return methods
    const q = search.toLowerCase()
    return methods.filter(m =>
      m.name.toLowerCase().includes(q) ||
      m.code.toLowerCase().includes(q) ||
      (m.account_number || '').toLowerCase().includes(q)
    )
  }, [methods, search])

  const activeCount = methods.filter(m => m.is_active).length

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-serif text-4xl text-[#1A3D2E]">Méthodes de paiement</h1>
          <p className="text-sm text-[#6B7F73] mt-1 max-w-2xl">
            Gérez les méthodes de paiement que vos clientes verront au moment du paiement.
            {methods.length > 0 && ` ${activeCount} active${activeCount > 1 ? 's' : ''} sur ${methods.length}.`}
          </p>
        </div>
        <button
          onClick={() => { setEditing(null); setModalOpen(true) }}
          className="bg-[#1A3D2E] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#2A5741] whitespace-nowrap"
        >
          + Nouvelle méthode
        </button>
      </div>

      {methods.length > 0 && (
        <div className="bg-white border border-[#E5E0D3] rounded-xl p-3">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher par nom, code, numéro..."
            className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
          />
        </div>
      )}

      {isLoading && (
        <div className="bg-white border border-[#E5E0D3] rounded-xl p-10 text-center text-sm text-[#6B7F73]">
          Chargement...
        </div>
      )}

      {!isLoading && methods.length === 0 && (
        <div className="bg-white border border-[#E5E0D3] rounded-xl p-16 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#FAF9F5] border border-[#E5E0D3] grid place-items-center text-[#C9A96E]">
            {ICON_PAYMENT}
          </div>
          <h2 className="font-serif text-2xl text-[#1A3D2E] mb-2">Aucune méthode de paiement</h2>
          <p className="text-sm text-[#6B7F73] mb-5 max-w-md mx-auto">
            Créez vos méthodes de paiement (Waafi, D-Money, virement bancaire...) pour que vos clientes puissent vous régler.
          </p>
          <button
            onClick={() => { setEditing(null); setModalOpen(true) }}
            className="bg-[#1A3D2E] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#2A5741]"
          >
            Créer ma première méthode
          </button>
        </div>
      )}

      {!isLoading && methods.length > 0 && filtered.length === 0 && (
        <div className="bg-white border border-[#E5E0D3] rounded-xl p-10 text-center text-sm text-[#6B7F73]">
          Aucune méthode ne correspond à votre recherche.
        </div>
      )}

      {!isLoading && filtered.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(m => (
            <MethodCard
              key={m.id}
              method={m}
              onEdit={() => { setEditing(m); setModalOpen(true) }}
            />
          ))}
        </div>
      )}

      {modalOpen && (
        <MethodFormModal
          method={editing}
          onClose={() => { setModalOpen(false); setEditing(null) }}
        />
      )}
    </div>
  )
}

function MethodCard({ method, onEdit }: { method: PaymentMethod; onEdit: () => void }) {
  const qc = useQueryClient()

  const toggleMut = useMutation({
    mutationFn: async () => (await api.post(`/seller/payments/methods/${method.id}/toggle/`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seller-payment-methods'] }),
  })

  const deleteMut = useMutation({
    mutationFn: async () => await api.delete(`/seller/payments/methods/${method.id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seller-payment-methods'] }),
  })

  return (
    <div className={`relative bg-white border ${method.is_active ? 'border-[#E5E0D3]' : 'border-[#E5E0D3]/60 opacity-75'} rounded-2xl p-5 overflow-hidden`}>
      <div className={`absolute top-0 left-0 right-0 h-[2px] ${method.is_active ? 'bg-[#C9A96E]' : 'bg-[#E5E0D3]'}`} />

      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          {method.logo_url ? (
            <img src={method.logo_url} alt={method.name} className="w-10 h-10 object-contain rounded-lg border border-[#E5E0D3] bg-white shrink-0" />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-[#FAF9F5] border border-[#E5E0D3] grid place-items-center text-[#C9A96E] shrink-0">
              {ICON_PAYMENT}
            </div>
          )}
          <div className="min-w-0">
            <strong className="block text-sm text-[#1A3D2E] truncate">{method.name}</strong>
            <code className="block text-[10px] text-[#6B7F73] font-mono truncate">{method.code}</code>
          </div>
        </div>
        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded shrink-0 ${
          method.is_active ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#F3F4F6] text-[#6B7F73]'
        }`}>
          {method.is_active ? 'Actif' : 'Inactif'}
        </span>
      </div>

      {method.account_number && (
        <div className="text-xs text-[#3C5547] mb-1">
          <span className="text-[#6B7F73]">Numéro :</span> <strong className="font-mono">{method.account_number}</strong>
        </div>
      )}
      {method.account_name && (
        <div className="text-xs text-[#3C5547] mb-2">
          <span className="text-[#6B7F73]">Bénéficiaire :</span> {method.account_name}
        </div>
      )}

      {method.description && (
        <p className="text-[11px] text-[#6B7F73] mb-3 line-clamp-2">{method.description}</p>
      )}

      <div className="flex gap-2 pt-3 border-t border-[#E5E0D3]">
        <button
          onClick={() => toggleMut.mutate()}
          disabled={toggleMut.isPending}
          className="flex-1 text-xs font-semibold py-2 rounded-lg border border-[#E5E0D3] text-[#1A3D2E] hover:border-[#C9A96E] transition disabled:opacity-50"
        >
          {method.is_active ? 'Désactiver' : 'Activer'}
        </button>
        <button
          onClick={onEdit}
          className="flex-1 text-xs font-semibold py-2 rounded-lg border border-[#E5E0D3] text-[#1A3D2E] hover:border-[#C9A96E] transition"
        >
          Modifier
        </button>
        <button
          onClick={() => {
            if (confirm(`Supprimer définitivement "${method.name}" ?`)) deleteMut.mutate()
          }}
          disabled={deleteMut.isPending}
          className="text-xs font-semibold py-2 px-3 rounded-lg border border-[#E5E0D3] text-[#B5484A] hover:border-[#B5484A] transition disabled:opacity-50"
          title="Supprimer"
        >
          ✕
        </button>
      </div>
    </div>
  )
}

function MethodFormModal({ method, onClose }: { method: PaymentMethod | null; onClose: () => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState<FormState>(() =>
    method
      ? {
          name: method.name,
          code: method.code,
          legacy_method: method.legacy_method,
          account_number: method.account_number,
          account_name: method.account_name,
          description: method.description,
          instructions: method.instructions,
          payment_details: method.payment_details,
          is_active: method.is_active,
          display_order: method.display_order,
        }
      : EMPTY_FORM
  )
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('name', form.name.trim())
      fd.append('code', form.code.trim())
      fd.append('legacy_method', form.legacy_method)
      fd.append('account_number', form.account_number.trim())
      fd.append('account_name', form.account_name.trim())
      fd.append('description', form.description.trim())
      fd.append('instructions', form.instructions.trim())
      fd.append('payment_details', form.payment_details.trim())
      fd.append('is_active', form.is_active ? 'true' : 'false')
      fd.append('display_order', String(form.display_order))
      if (logoFile) fd.append('logo', logoFile)

      const config = { headers: { 'Content-Type': 'multipart/form-data' } }
      if (method) {
        await api.patch(`/seller/payments/methods/${method.id}/`, fd, config)
      } else {
        await api.post('/seller/payments/methods/', fd, config)
      }
      qc.invalidateQueries({ queryKey: ['seller-payment-methods'] })
      onClose()
    } catch (err: any) {
      const d = err?.response?.data
      if (typeof d === 'string') setError(d)
      else if (d?.detail) setError(d.detail)
      else if (d && typeof d === 'object') {
        const firstKey = Object.keys(d)[0]
        const val = (d as any)[firstKey]
        setError(`${firstKey} : ${Array.isArray(val) ? val[0] : val}`)
      } else setError("Erreur lors de l'enregistrement.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-[100] flex items-start justify-center overflow-y-auto p-4">
      <div className="bg-white rounded-3xl w-full max-w-2xl my-8 shadow-2xl border border-[#E5E0D3]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D3]">
          <h2 className="font-serif text-2xl text-[#1A3D2E]">
            {method ? 'Modifier la méthode' : 'Nouvelle méthode de paiement'}
          </h2>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#FAF9F5] hover:bg-[#E5E0D3] text-[#3C5547]"
          >
            ✕
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Nom de la méthode *" required>
              <input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                required
                className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
                placeholder="Ex. Waafi, D-Money, CACBank"
              />
            </Field>

            <Field label="Code interne *" required hint="Sans espaces, unique dans votre boutique">
              <input
                value={form.code}
                onChange={e => setForm({ ...form, code: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                required
                className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none font-mono"
                placeholder="waafi"
              />
            </Field>

            <Field label="Type de méthode">
              <select
                value={form.legacy_method}
                onChange={e => setForm({ ...form, legacy_method: e.target.value })}
                className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
              >
                <option value="mobile_money">Mobile Money</option>
                <option value="virement">Virement bancaire</option>
                <option value="autre">Autre</option>
              </select>
            </Field>

            <Field label="Ordre d'affichage" hint="Plus petit = en premier">
              <input
                type="number"
                min="0"
                value={form.display_order}
                onChange={e => setForm({ ...form, display_order: Number(e.target.value) })}
                className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
              />
            </Field>

            <Field label="Numéro / IBAN" hint="Affiché à la cliente">
              <input
                value={form.account_number}
                onChange={e => setForm({ ...form, account_number: e.target.value })}
                className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none font-mono"
                placeholder="+253 XX XX XX XX"
              />
            </Field>

            <Field label="Nom du bénéficiaire">
              <input
                value={form.account_name}
                onChange={e => setForm({ ...form, account_name: e.target.value })}
                className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
                placeholder="Ex. Ma Boutique SARL"
              />
            </Field>
          </div>

          <Field label="Description courte (optionnelle)">
            <textarea
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              rows={2}
              className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
              placeholder="Ex. Paiement mobile via l'application Waafi"
            />
          </Field>

          <Field label="Instructions pour la cliente" hint="Étapes détaillées affichées pendant le paiement">
            <textarea
              value={form.instructions}
              onChange={e => setForm({ ...form, instructions: e.target.value })}
              rows={3}
              className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
              placeholder="Ex. 1. Ouvrez Waafi 2. Envoyez le montant exact 3. Envoyez-nous la capture"
            />
          </Field>

          <Field label="Détails complémentaires (optionnel)">
            <textarea
              value={form.payment_details}
              onChange={e => setForm({ ...form, payment_details: e.target.value })}
              rows={2}
              className="w-full border border-[#E5E0D3] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#C9A96E] outline-none"
            />
          </Field>

          <Field label="Logo (optionnel)">
            <input
              type="file"
              accept="image/*"
              onChange={e => setLogoFile(e.target.files?.[0] || null)}
              className="text-sm"
            />
            {method?.logo_url && !logoFile && (
              <div className="mt-2 flex items-center gap-2">
                <img
                  src={method.logo_url}
                  alt="Logo actuel"
                  className="w-12 h-12 object-contain rounded border border-[#E5E0D3] bg-white"
                />
                <span className="text-xs text-[#6B7F73]">Logo actuel (sera remplacé si vous en choisissez un nouveau)</span>
              </div>
            )}
          </Field>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={e => setForm({ ...form, is_active: e.target.checked })}
              className="accent-[#1A3D2E]"
            />
            <span>Méthode active (visible par les clientes au moment du paiement)</span>
          </label>

          <div className="flex justify-end gap-2 pt-4 border-t border-[#E5E0D3]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-5 py-2.5 rounded-lg border border-[#E5E0D3] text-sm font-semibold text-[#3C5547] hover:border-[#C9A96E] disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#1A3D2E] text-white text-sm font-semibold hover:bg-[#2A5741] disabled:opacity-50"
            >
              {saving ? 'Enregistrement...' : method ? 'Enregistrer' : 'Créer la méthode'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string
  required?: boolean
  hint?: string
  children: ReactNode
}) {
  return (
    <div>
      <label className="block text-[10px] font-bold tracking-[0.16em] uppercase text-[#6B7F73] mb-1">
        {label}
        {required && <span className="text-[#B5484A]"> *</span>}
      </label>
      {children}
      {hint && <p className="text-[10px] text-[#A69C91] mt-1">{hint}</p>}
    </div>
  )
}