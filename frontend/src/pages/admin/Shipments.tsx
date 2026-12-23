import { useState } from 'react'
import { useQueryClient, useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, inputCls, selectCls } from '../../components/admin/AdminFormField'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Shipment {
  id: number
  order_number?: string
  order?: { id: number; number: string }
  carrier_name?: string
  carrier?: { id: number; name: string }
  tracking_number?: string
  status: string
  shipped_at?: string
  delivered_at?: string
  cost?: string
  order_id?: number
  carrier_id?: number
}

interface Carrier {
  id: number
  name: string
  code?: string
  is_active: boolean
}

interface Order {
  id: number
  number: string
  status: string
}

interface ShipmentForm {
  order_id: string
  carrier_id: string
  tracking_number: string
  cost: string
}

const EMPTY_FORM: ShipmentForm = { order_id: '', carrier_id: '', tracking_number: '', cost: '' }

const STATUS_LABELS: Record<string, string> = {
  a_preparer: 'À préparer',
  en_preparation: 'En préparation',
  prete_a_expedier: 'Prête à expédier',
  expediee: 'Expédiée',
  en_transit: 'En transit',
  en_cours_de_livraison: 'En cours de livraison',
  livree: 'Livrée',
  echec_livraison: 'Échec de livraison',
  retour_en_cours: 'Retour en cours',
  retournee: 'Retournée',
}

const EVENT_STATUSES = ['en_preparation', 'expediee', 'en_transit', 'en_cours_de_livraison', 'livree', 'echec_livraison', 'retournee']

function fmtDate(v?: string) {
  return v ? new Date(v).toLocaleDateString('fr-FR') : '—'
}

export function AdminShipments() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<ShipmentForm>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [statusModal, setStatusModal] = useState<Shipment | null>(null)
  const [newStatus, setNewStatus] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [statusSaving, setStatusSaving] = useState(false)

  const { data, isLoading, isError, error } = useAdminList<Shipment>(
    '/admin/shipping/shipments/',
    search ? { search } : undefined
  )
  const shipments = unwrapList<Shipment>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  // Fetch carriers + orders pour le formulaire
  const { data: carriersData } = useQuery<{ results: Carrier[] } | Carrier[]>({
    queryKey: ['carriers-select'],
    queryFn: async () => (await api.get('/admin/shipping/carriers/')).data,
    enabled: showForm,
  })
  const carriers = Array.isArray(carriersData) ? carriersData : carriersData?.results ?? []

  const { data: ordersData } = useQuery<{ results: Order[] } | Order[]>({
    queryKey: ['orders-select'],
    queryFn: async () => (await api.get('/admin/orders/')).data,
    enabled: showForm,
  })
  const orders = Array.isArray(ordersData) ? ordersData : ordersData?.results ?? []
  const eligibleOrders = orders.filter((o) => ['paiement_verifie', 'en_preparation', 'expediee'].includes(o.status))

  const openCreate = () => {
    setForm(EMPTY_FORM)
    setFormError(null)
    setShowForm(true)
  }

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!form.order_id || !form.carrier_id) {
      setFormError('Commande et transporteur sont obligatoires')
      return
    }
    setSaving(true)
    try {
      const payload: any = {
        order: Number(form.order_id),
        carrier: Number(form.carrier_id),
        tracking_number: form.tracking_number.trim(),
      }
      if (form.cost) payload.cost = form.cost
      await api.post('/admin/shipping/shipments/', payload)
      setShowForm(false)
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

  const openStatusModal = (s: Shipment) => {
    setStatusModal(s)
    setNewStatus('')
    setStatusNote('')
  }

  const submitStatus = async () => {
    if (!statusModal || !newStatus) return
    setStatusSaving(true)
    try {
      await api.post(`/admin/shipping/shipments/${statusModal.id}/events/`, {
        status: newStatus,
        note: statusNote.trim(),
      })
      setStatusModal(null)
      refresh()
    } catch (e: any) {
      const d = e?.response?.data
      let msg = 'Erreur'
      if (typeof d === 'string') msg = d
      else if (d?.detail) msg = d.detail
      else if (d && typeof d === 'object') {
        msg = Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' • ')
      }
      alert(msg)
    } finally {
      setStatusSaving(false)
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  const inTransit = shipments.filter((s) => s.status === 'en_transit' || s.status === 'en_cours_de_livraison').length
  const delivered = shipments.filter((s) => s.status === 'livree').length

  return (
    <div>
      <AdminPageHeader
        kicker="Logistique"
        title="Livraisons"
        subtitle="Créez et suivez les expéditions"
        action={
          <button onClick={openCreate} className="btn btn-gold btn-sm">+ Nouvelle expédition</button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="border border-line bg-surface p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Total colis</div>
          <div className="font-display text-[30px] leading-none">{shipments.length}</div>
        </div>
        <div className="border border-line bg-surface p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">En transit</div>
          <div className="font-display text-[30px] leading-none">{inTransit}</div>
        </div>
        <div className="border border-accent bg-accent-soft p-5">
          <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-1">Livrés</div>
          <div className="font-display text-[30px] leading-none">{delivered}</div>
        </div>
      </div>

      <div className="mb-4 max-w-[320px]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher n° commande / tracking…"
          className={inputCls}
        />
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : shipments.length === 0 ? (
        <div className="store-empty">
          <h2>Aucune livraison</h2>
          <p>Créez votre première expédition.</p>
          <button onClick={openCreate} className="btn btn-gold btn-sm mt-4">+ Créer une expédition</button>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold">Commande</th>
                <th className="text-left p-3 font-bold">Transporteur</th>
                <th className="text-left p-3 font-bold">Tracking</th>
                <th className="text-left p-3 font-bold">Expédié le</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((s) => (
                <tr key={s.id} className="border-b border-line hover:bg-surface-alt transition-colors">
                  <td className="p-3 font-medium">{s.order?.number || s.order_number || '—'}</td>
                  <td className="p-3 text-muted">{s.carrier?.name || s.carrier_name || '—'}</td>
                  <td className="p-3 font-mono text-[11px]">{s.tracking_number || '—'}</td>
                  <td className="p-3 text-muted">{fmtDate(s.shipped_at)}</td>
                  <td className="p-3">
                    <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${
                      s.status === 'livree' ? 'bg-accent-soft text-accent-dark' :
                      s.status === 'en_transit' || s.status === 'en_cours_de_livraison' || s.status === 'expediee' ? 'bg-yellow-100 text-yellow-800' :
                      s.status === 'echec_livraison' || s.status === 'retournee' ? 'bg-red-100 text-red-700' :
                      'bg-surface-alt text-muted'
                    }`}>
                      {STATUS_LABELS[s.status] || s.status}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => openStatusModal(s)}
                      className="btn btn-outline btn-sm"
                    >
                      Changer statut
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Créer */}
      <AdminModal
        open={showForm}
        onClose={() => { setShowForm(false); setForm(EMPTY_FORM) }}
        title="Nouvelle expédition"
        kicker="Logistique"
        footer={
          <>
            <button
              type="button"
              onClick={() => { setShowForm(false); setForm(EMPTY_FORM) }}
              className="btn btn-outline btn-sm"
              disabled={saving}
            >
              Annuler
            </button>
            <button
              type="submit"
              form="shipment-form"
              className="btn btn-gold btn-sm"
              disabled={saving}
            >
              {saving ? 'Création…' : 'Créer l\'expédition'}
            </button>
          </>
        }
      >
        <form id="shipment-form" onSubmit={submitCreate} className="space-y-5">
          {formError && (
            <div className="border border-red-300 bg-red-50 text-red-700 px-4 py-3 text-[12px]">
              {formError}
            </div>
          )}

          <AdminFormField label="Commande" required hint="Seules les commandes payées/préparées/expédiées sont disponibles">
            <select
              value={form.order_id}
              onChange={(e) => setForm({ ...form, order_id: e.target.value })}
              required
              className={selectCls}
            >
              <option value="">— Choisir une commande —</option>
              {eligibleOrders.map((o) => (
                <option key={o.id} value={o.id}>{o.number} ({STATUS_LABELS[o.status] || o.status})</option>
              ))}
            </select>
          </AdminFormField>

          <AdminFormField label="Transporteur" required>
            <select
              value={form.carrier_id}
              onChange={(e) => setForm({ ...form, carrier_id: e.target.value })}
              required
              className={selectCls}
            >
              <option value="">— Choisir un transporteur —</option>
              {carriers.filter((c) => c.is_active).map((c) => (
                <option key={c.id} value={c.id}>{c.name}{c.code ? ` (${c.code})` : ''}</option>
              ))}
            </select>
          </AdminFormField>

          <AdminFormField label="Numéro de tracking" hint="Optionnel — peut être ajouté plus tard">
            <input
              value={form.tracking_number}
              onChange={(e) => setForm({ ...form, tracking_number: e.target.value })}
              placeholder="Ex. TEST123"
              className={inputCls + ' font-mono'}
            />
          </AdminFormField>

          <AdminFormField label="Coût d'expédition (FDJ)" hint="Optionnel">
            <input
              type="number"
              step="0.01"
              value={form.cost}
              onChange={(e) => setForm({ ...form, cost: e.target.value })}
              placeholder="0.00"
              className={inputCls}
            />
          </AdminFormField>
        </form>
      </AdminModal>

      {/* Modal Changer statut */}
      <AdminModal
        open={!!statusModal}
        onClose={() => setStatusModal(null)}
        title="Ajouter un événement"
        kicker={statusModal ? `Expédition ${statusModal.tracking_number || '#' + statusModal.id}` : ''}
        footer={
          <>
            <button
              type="button"
              onClick={() => setStatusModal(null)}
              className="btn btn-outline btn-sm"
              disabled={statusSaving}
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={submitStatus}
              className="btn btn-gold btn-sm"
              disabled={statusSaving || !newStatus}
            >
              {statusSaving ? 'Enregistrement…' : 'Ajouter l\'événement'}
            </button>
          </>
        }
      >
        {statusModal && (
          <div className="space-y-5">
            <div className="border border-line bg-surface-alt p-3 text-[12px]">
              <div className="flex justify-between">
                <span className="text-muted">Commande</span>
                <span className="font-medium">{statusModal.order?.number || statusModal.order_number || '—'}</span>
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-muted">Statut actuel</span>
                <span className="font-medium">{STATUS_LABELS[statusModal.status] || statusModal.status}</span>
              </div>
            </div>

            <AdminFormField label="Nouveau statut" required>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className={selectCls}
              >
                <option value="">— Choisir —</option>
                {EVENT_STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s] || s}</option>
                ))}
              </select>
            </AdminFormField>

            <AdminFormField label="Note (optionnel)" hint="Lieu, commentaire, info livreur…">
              <textarea
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                rows={3}
                placeholder="Ex. Colis remis au hub de Djibouti"
                className={inputCls + ' resize-y'}
              />
            </AdminFormField>
          </div>
        )}
      </AdminModal>
    </div>
  )
}