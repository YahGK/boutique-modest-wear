import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtEUR, fmtDateTime } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Shipment {
  id: number
  number: string
  order_number: string
  carrier_name: string | null
  tracking_number: string
  computed_tracking_url: string
  status: string
  shipping_cost: string
  created_at: string
  events: Array<{ id: number; status: string; location: string; description: string; occurred_at: string }>
}

const STATUSES = ['a_preparer', 'en_preparation', 'prete_a_expedier', 'expediee', 'en_transit', 'en_cours_de_livraison', 'livree', 'echec_livraison', 'retour_en_cours', 'retournee']

export function AdminShipments() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState<Shipment | null>(null)
  const [eventStatus, setEventStatus] = useState('expediee')
  const [eventLocation, setEventLocation] = useState('')
  const [eventDesc, setEventDesc] = useState('')

  const { data, isLoading } = useQuery<Shipment[]>({
    queryKey: ['admin-shipments'],
    queryFn: async () => {
      const r = await api.get('/admin/shipping/shipments/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const addEvent = useMutation({
    mutationFn: async ({ id, status, location, description }: { id: number; status: string; location: string; description: string }) => {
      await api.post(`/admin/shipping/shipments/${id}/events/`, { status, location, description })
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-shipments'] }); setEventLocation(''); setEventDesc('') },
  })

  const shipments = useMemo(() => {
    if (!data) return []
    let list = data
    if (statusFilter) list = list.filter((s) => s.status === statusFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((s) => `${s.number} ${s.order_number} ${s.tracking_number}`.toLowerCase().includes(q))
    }
    return list
  }, [data, statusFilter, search])

  const columns: Column<Shipment>[] = [
    { key: 'number', label: 'N° expédition', render: (s) => <strong>{s.number}</strong> },
    { key: 'order', label: 'Commande', render: (s) => s.order_number },
    { key: 'carrier', label: 'Transporteur', render: (s) => s.carrier_name ?? '—' },
    { key: 'tracking', label: 'Suivi', render: (s) => s.tracking_number || '—' },
    { key: 'status', label: 'Statut', render: (s) => <StatusPill status={s.status} gender="f" /> },
    { key: 'cost', label: 'Coût', render: (s) => fmtEUR(s.shipping_cost) },
    {
      key: 'actions',
      label: 'Actions',
      render: (s) => (
        <button onClick={() => setDetail(s)} className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]">Suivi</button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Livraisons" subtitle="Suivi centralisé des expéditions." />
      <div className="flex flex-wrap gap-3 mb-4">
        <input type="search" placeholder="Rechercher…" value={search} onChange={(e) => setSearch(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:min-w-[240px]" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa]">
          <option value="">Tous les statuts</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">{shipments.length} expédition{shipments.length > 1 ? 's' : ''}</span>
      </div>
      {isLoading ? <div className="text-sm text-[#92877c]">Chargement…</div> : (
        <DataTable columns={columns} rows={shipments} keyExtractor={(s) => s.id} emptyText="Aucune expédition." />
      )}
      <Modal
        open={!!detail}
        title={detail ? `Expédition ${detail.number}` : ''}
        onClose={() => setDetail(null)}
        footer={<button onClick={() => setDetail(null)} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold">Fermer</button>}
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div><div className="text-[#988e83]">Commande</div><strong>{detail.order_number}</strong></div>
              <div><div className="text-[#988e83]">Transporteur</div><strong>{detail.carrier_name ?? '—'}</strong></div>
              <div><div className="text-[#988e83]">Suivi</div><strong>{detail.tracking_number || '—'}</strong></div>
              <div><div className="text-[#988e83]">Statut</div><StatusPill status={detail.status} gender="f" /></div>
            </div>
            <div>
              <div className="text-[#988e83] text-xs mb-2">Historique ({detail.events.length})</div>
              <div className="space-y-1">
                {detail.events.map((e) => (
                  <div key={e.id} className="border border-[#f0ebe5] rounded p-2 text-xs">
                    <div className="flex justify-between mb-1"><StatusPill status={e.status} gender="f" /><span className="text-[10px] text-[#a69c91]">{fmtDateTime(e.occurred_at)}</span></div>
                    {e.location && <div>📍 {e.location}</div>}
                    {e.description && <div>{e.description}</div>}
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-[#f0ebe5] pt-4 space-y-2">
              <div className="text-[#988e83] text-xs">Ajouter un événement</div>
              <select value={eventStatus} onChange={(e) => setEventStatus(e.target.value)} className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs">
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input value={eventLocation} onChange={(e) => setEventLocation(e.target.value)} placeholder="Localisation" className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs" />
              <input value={eventDesc} onChange={(e) => setEventDesc(e.target.value)} placeholder="Description" className="w-full border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs" />
              <button disabled={addEvent.isPending} onClick={() => addEvent.mutate({ id: detail.id, status: eventStatus, location: eventLocation, description: eventDesc })} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
                {addEvent.isPending ? 'Ajout…' : "Ajouter l'événement"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}