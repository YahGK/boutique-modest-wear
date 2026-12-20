import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Plan {
  id: number
  name: string
  slug: string
  description: string
  price: string
  duration_days: number
  max_products: number
  features: string[]
  is_active: boolean
  order: number
}

interface SellerSub {
  id: number
  seller: number
  seller_name: string | null
  plan: number
  plan_name: string | null
  plan_price: string | null
  started_at: string
  expires_at: string
  status: string
  auto_renew: boolean
  cancelled_at: string | null
}

interface SubSummary {
  active_count: number
  expired_count: number
  cancelled_count: number
  revenue_total: string
  by_plan: Array<{ plan__name: string; count: number }>
}

export function AdminSubscriptions() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'list' | 'plans'>('list')
  const [planForm, setPlanForm] = useState<Partial<Plan> | null>(null)
  const [deletingPlan, setDeletingPlan] = useState<Plan | null>(null)

  const { data: subs, isLoading: loadingList } = useQuery<SellerSub[]>({
    queryKey: ['admin-subscriptions'],
    queryFn: async () => {
      const r = await api.get('/admin/subscriptions/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
    enabled: true,
  })

  const { data: summary } = useQuery<SubSummary>({
    queryKey: ['admin-subscriptions-summary'],
    queryFn: async () => (await api.get('/admin/subscriptions/summary/')).data,
  })

  const { data: plans, isLoading: loadingPlans } = useQuery<Plan[]>({
    queryKey: ['admin-subscription-plans'],
    queryFn: async () => {
      const r = await api.get('/admin/subscriptions/plans/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
    enabled: true,
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-subscriptions'] })
    qc.invalidateQueries({ queryKey: ['admin-subscriptions-summary'] })
    qc.invalidateQueries({ queryKey: ['admin-subscription-plans'] })
  }

  const savePlan = useMutation({
    mutationFn: async (form: Partial<Plan>) => {
      const body = {
        name: form.name,
        slug: form.slug || form.name?.toLowerCase().replace(/\s+/g, '-'),
        description: form.description ?? '',
        price: form.price ?? '0',
        duration_days: form.duration_days ?? 30,
        max_products: form.max_products ?? 10,
        features: form.features ?? [],
        is_active: form.is_active ?? true,
        order: form.order ?? 0,
      }
      if (form.id) {
        await api.patch(`/admin/subscriptions/plans/${form.id}/`, body)
      } else {
        await api.post('/admin/subscriptions/plans/', body)
      }
    },
    onSuccess: () => {
      invalidate()
      setPlanForm(null)
    },
  })

  const deletePlan = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/subscriptions/plans/${id}/`)
    },
    onSuccess: () => {
      invalidate()
      setDeletingPlan(null)
    },
  })

  const subCols: Column<SellerSub>[] = [
    { key: 'seller', label: 'Vendeur', render: (s) => <strong>{s.seller_name ?? '—'}</strong> },
    { key: 'plan', label: 'Formule', render: (s) => s.plan_name ?? '—' },
    { key: 'price', label: 'Prix', render: (s) => fmtEUR(s.plan_price ?? 0) },
    { key: 'period', label: 'Début', render: (s) => fmtDate(s.started_at) },
    { key: 'expires', label: 'Expire le', render: (s) => fmtDate(s.expires_at) },
    { key: 'status', label: 'Statut', render: (s) => <StatusPill status={s.status} gender="f" /> },
  ]

  const planCols: Column<Plan>[] = [
    {
      key: 'name',
      label: 'Formule',
      render: (p) => (
        <div>
          <strong>{p.name}</strong>
          <div className="text-[10px] text-[#a69c91]">/{p.slug}</div>
        </div>
      ),
    },
    { key: 'price', label: 'Prix', render: (p) => <strong>{fmtEUR(p.price)}</strong> },
    { key: 'duration', label: 'Durée', render: (p) => `${p.duration_days} jours` },
    { key: 'max', label: 'Max produits', render: (p) => p.max_products },
    {
      key: 'active',
      label: 'Statut',
      render: (p) => <StatusPill status={p.is_active ? 'active' : 'suspended'} gender="f" />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (p) => (
        <div className="flex gap-1.5">
          <button
            onClick={() => setPlanForm(p)}
            className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]"
          >
            Modifier
          </button>
          <button
            onClick={() => setDeletingPlan(p)}
            className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80"
          >
            Supprimer
          </button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Abonnements"
        subtitle="Formules vendeurs et périodes de validité."
        actions={
          tab === 'plans' ? (
            <button
              onClick={() =>
                setPlanForm({
                  name: '',
                  slug: '',
                  description: '',
                  price: '0',
                  duration_days: 30,
                  max_products: 10,
                  features: [],
                  is_active: true,
                  order: 0,
                })
              }
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold"
            >
              + Nouvelle formule
            </button>
          ) : undefined
        }
      />

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          <div className="bg-[#efebe5] border border-[#eee6dc] rounded-xl p-5">
            <div className="text-xs text-[#887e73]">Abonnements actifs</div>
            <div className="font-serif text-3xl mt-3 text-[#2c2723]">{summary.active_count}</div>
          </div>
          <div className="bg-[#f2eee7] border border-[#eee6dc] rounded-xl p-5">
            <div className="text-xs text-[#887e73]">Expirés</div>
            <div className="font-serif text-3xl mt-3 text-[#2c2723]">{summary.expired_count}</div>
          </div>
          <div className="bg-[#f2eae7] border border-[#eee6dc] rounded-xl p-5">
            <div className="text-xs text-[#887e73]">Annulés</div>
            <div className="font-serif text-3xl mt-3 text-[#2c2723]">{summary.cancelled_count}</div>
          </div>
          <div className="bg-[#edf0e8] border border-[#eee6dc] rounded-xl p-5">
            <div className="text-xs text-[#887e73]">Revenus abonnements</div>
            <div className="font-serif text-3xl mt-3 text-[#2c2723]">{fmtEUR(summary.revenue_total)}</div>
          </div>
        </div>
      )}

      <div className="flex gap-2 mb-4 border-b border-[#e8e0d6]">
        <button
          onClick={() => setTab('list')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 -mb-px ${
            tab === 'list'
              ? 'border-[#342c25] text-[#2c2723]'
              : 'border-transparent text-[#988e83] hover:text-[#433c35]'
          }`}
        >
          Abonnements vendeurs
        </button>
        <button
          onClick={() => setTab('plans')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 -mb-px ${
            tab === 'plans'
              ? 'border-[#342c25] text-[#2c2723]'
              : 'border-transparent text-[#988e83] hover:text-[#433c35]'
          }`}
        >
          Formules ({plans?.length ?? 0})
        </button>
      </div>

      {tab === 'list' && (
        loadingList ? (
          <div className="text-sm text-[#92877c]">Chargement…</div>
        ) : (
          <DataTable
            columns={subCols}
            rows={subs ?? []}
            keyExtractor={(s) => s.id}
            emptyText="Aucun abonnement vendeur."
          />
        )
      )}

      {tab === 'plans' && (
        loadingPlans ? (
          <div className="text-sm text-[#92877c]">Chargement…</div>
        ) : (
          <DataTable
            columns={planCols}
            rows={plans ?? []}
            keyExtractor={(p) => p.id}
            emptyText="Aucune formule."
          />
        )
      )}

      {/* Modal plan */}
      <Modal
        open={!!planForm}
        title={planForm?.id ? 'Modifier la formule' : 'Nouvelle formule'}
        onClose={() => setPlanForm(null)}
        footer={
          <>
            <button
              onClick={() => setPlanForm(null)}
              className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
            >
              Annuler
            </button>
            <button
              disabled={!planForm?.name?.trim() || savePlan.isPending}
              onClick={() => planForm && savePlan.mutate(planForm)}
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold disabled:opacity-50"
            >
              {savePlan.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </>
        }
      >
        {planForm && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="flex flex-col gap-1">
              Nom *
              <input
                value={planForm.name ?? ''}
                onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1">
              Slug (auto si vide)
              <input
                value={planForm.slug ?? ''}
                onChange={(e) => setPlanForm({ ...planForm, slug: e.target.value })}
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1">
              Prix (EUR)
              <input
                type="number"
                step="0.01"
                value={planForm.price ?? '0'}
                onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1">
              Durée (jours)
              <input
                type="number"
                value={planForm.duration_days ?? 30}
                onChange={(e) =>
                  setPlanForm({ ...planForm, duration_days: Number(e.target.value) })
                }
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1">
              Max produits
              <input
                type="number"
                value={planForm.max_products ?? 10}
                onChange={(e) =>
                  setPlanForm({ ...planForm, max_products: Number(e.target.value) })
                }
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1">
              Ordre d'affichage
              <input
                type="number"
                value={planForm.order ?? 0}
                onChange={(e) => setPlanForm({ ...planForm, order: Number(e.target.value) })}
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1 col-span-2">
              Description
              <textarea
                rows={2}
                value={planForm.description ?? ''}
                onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex items-center gap-2 col-span-2">
              <input
                type="checkbox"
                checked={planForm.is_active ?? true}
                onChange={(e) => setPlanForm({ ...planForm, is_active: e.target.checked })}
              />
              Formule active
            </label>
          </div>
        )}
      </Modal>

      <Modal
        open={!!deletingPlan}
        title="Supprimer la formule"
        onClose={() => setDeletingPlan(null)}
        footer={
          <>
            <button
              onClick={() => setDeletingPlan(null)}
              className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
            >
              Annuler
            </button>
            <button
              disabled={deletePlan.isPending}
              onClick={() => deletingPlan && deletePlan.mutate(deletingPlan.id)}
              className="bg-[#a46a62] text-white! rounded-lg px-4 py-2 text-xs disabled:opacity-50"
            >
              {deletePlan.isPending ? 'Suppression…' : 'Supprimer'}
            </button>
          </>
        }
      >
        <p className="text-sm">
          Supprimer <strong>{deletingPlan?.name}</strong> ? Les abonnements existants restent liés Ã  cette formule (historique préservé).
        </p>
      </Modal>
    </div>
  )
}
