import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface Commission {
  id: number
  order_number: string | null
  suborder_number: string | null
  seller_name: string | null
  rule_name: string | null
  base_amount: string
  rate_applied: string
  fixed_applied: string
  amount: string
  note: string
  created_at: string
}

interface Rule {
  id: number
  name: string
  description: string
  rule_type: 'percent' | 'fixed'
  rate_percent: string
  fixed_amount: string
  category_name: string | null
  seller_name: string | null
  priority: number
  valid_from: string | null
  valid_to: string | null
  is_active: boolean
  created_at: string
}

interface Summary {
  total: string
  total_last_30d: string
  by_seller: Array<{ seller__commercial_name: string; total: string; count: number }>
  top_rules: Array<{ rule__name: string; total: string; count: number }>
}

export function AdminCommissions() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'list' | 'rules'>('list')
  const [search, setSearch] = useState('')

  const { data: commissions, isLoading: loadingList } = useQuery<Commission[]>({
    queryKey: ['admin-commissions'],
    queryFn: async () => {
      const r = await api.get('/admin/commissions/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
    enabled: true,
  })

  const { data: summary } = useQuery<Summary>({
    queryKey: ['admin-commissions-summary'],
    queryFn: async () => (await api.get('/admin/commissions/summary/')).data,
  })

  const { data: rules, isLoading: loadingRules } = useQuery<Rule[]>({
    queryKey: ['admin-commission-rules'],
    queryFn: async () => {
      const r = await api.get('/admin/commissions/rules/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
    enabled: true,
  })

  const [ruleForm, setRuleForm] = useState<Partial<Rule> | null>(null)
  const [deletingRule, setDeletingRule] = useState<Rule | null>(null)

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-commissions'] })
    qc.invalidateQueries({ queryKey: ['admin-commissions-summary'] })
    qc.invalidateQueries({ queryKey: ['admin-commission-rules'] })
  }

  const saveRule = useMutation({
    mutationFn: async (form: Partial<Rule>) => {
      const body = {
        name: form.name,
        description: form.description ?? '',
        rule_type: form.rule_type ?? 'percent',
        rate_percent: form.rate_percent ?? '0',
        fixed_amount: form.fixed_amount ?? '0',
        priority: form.priority ?? 0,
        is_active: form.is_active ?? true,
      }
      if (form.id) {
        await api.patch(`/admin/commissions/rules/${form.id}/`, body)
      } else {
        await api.post('/admin/commissions/rules/', body)
      }
    },
    onSuccess: () => {
      invalidate()
      setRuleForm(null)
    },
  })

  const deleteRule = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/commissions/rules/${id}/`)
    },
    onSuccess: () => {
      invalidate()
      setDeletingRule(null)
    },
  })

  const filteredCommissions = useMemo(() => {
    if (!commissions) return []
    if (!search) return commissions
    const q = search.toLowerCase()
    return commissions.filter((c) =>
      `${c.order_number ?? ''} ${c.seller_name ?? ''} ${c.rule_name ?? ''}`.toLowerCase().includes(q)
    )
  }, [commissions, search])

  const commissionCols: Column<Commission>[] = [
    { key: 'order', label: 'Commande', render: (c) => <strong>{c.order_number ?? '—'}</strong> },
    { key: 'seller', label: 'Vendeur', render: (c) => c.seller_name ?? '—' },
    { key: 'rule', label: 'Règle', render: (c) => c.rule_name ?? '—' },
    { key: 'base', label: 'Base', render: (c) => fmtEUR(c.base_amount) },
    { key: 'rate', label: 'Taux', render: (c) => `${c.rate_applied}%` },
    { key: 'amount', label: 'Commission', render: (c) => <strong>{fmtEUR(c.amount)}</strong> },
    { key: 'date', label: 'Date', render: (c) => fmtDate(c.created_at) },
  ]

  const ruleCols: Column<Rule>[] = [
    {
      key: 'name',
      label: 'Règle',
      render: (r) => (
        <div>
          <strong>{r.name}</strong>
          {r.description && (
            <div className="text-[10px] text-[#a69c91]">{r.description}</div>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Type',
      render: (r) => (r.rule_type === 'percent' ? 'Pourcentage' : 'Montant fixe'),
    },
    {
      key: 'value',
      label: 'Valeur',
      render: (r) =>
        r.rule_type === 'percent' ? `${r.rate_percent}%` : fmtEUR(r.fixed_amount),
    },
    { key: 'scope', label: 'Portée', render: (r) => {
      if (r.seller_name) return `Vendeur : ${r.seller_name}`
      if (r.category_name) return `Catégorie : ${r.category_name}`
      return 'Globale'
    }},
    { key: 'priority', label: 'Priorité', render: (r) => r.priority },
    {
      key: 'active',
      label: 'Statut',
      render: (r) => <StatusPill status={r.is_active ? 'active' : 'suspended'} gender="f" />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex gap-1.5">
          <button
            onClick={() => setRuleForm(r)}
            className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]"
          >
            Modifier
          </button>
          <button
            onClick={() => setDeletingRule(r)}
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
        title="Commissions"
        subtitle="Revenus de la plateforme sur les ventes (distinct des abonnements)."
        actions={
          tab === 'rules' ? (
            <button
              onClick={() =>
                setRuleForm({
                  name: '',
                  description: '',
                  rule_type: 'percent',
                  rate_percent: '10',
                  fixed_amount: '0',
                  priority: 0,
                  is_active: true,
                })
              }
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold"
            >
              + Nouvelle règle
            </button>
          ) : undefined
        }
      />

      {/* KPIs */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          <div className="bg-[#efebe5] border border-[#eee6dc] rounded-xl p-5">
            <div className="text-xs text-[#887e73]">Total commissions</div>
            <div className="font-serif text-3xl mt-3 text-[#2c2723]">{fmtEUR(summary.total)}</div>
          </div>
          <div className="bg-[#f2eee7] border border-[#eee6dc] rounded-xl p-5">
            <div className="text-xs text-[#887e73]">30 derniers jours</div>
            <div className="font-serif text-3xl mt-3 text-[#2c2723]">{fmtEUR(summary.total_last_30d)}</div>
          </div>
          <div className="bg-[#f2eae7] border border-[#eee6dc] rounded-xl p-5">
            <div className="text-xs text-[#887e73]">Top vendeur</div>
            <div className="font-serif text-lg mt-3 text-[#2c2723]">
              {summary.by_seller[0]?.seller__commercial_name ?? '—'}
            </div>
            <div className="text-[10px] text-[#a49a90] mt-1">
              {summary.by_seller[0] ? `${fmtEUR(summary.by_seller[0].total)} (${summary.by_seller[0].count} ventes)` : ''}
            </div>
          </div>
          <div className="bg-[#edf0e8] border border-[#eee6dc] rounded-xl p-5">
            <div className="text-xs text-[#887e73]">Règle la plus utilisée</div>
            <div className="font-serif text-lg mt-3 text-[#2c2723]">
              {summary.top_rules[0]?.rule__name ?? '—'}
            </div>
            <div className="text-[10px] text-[#a49a90] mt-1">
              {summary.top_rules[0] ? `${summary.top_rules[0].count} ventes` : ''}
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 mb-4 border-b border-[#e8e0d6]">
        <button
          onClick={() => setTab('list')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 -mb-px ${
            tab === 'list'
              ? 'border-[#342c25] text-[#2c2723]'
              : 'border-transparent text-[#988e83] hover:text-[#433c35]'
          }`}
        >
          Commissions appliquées
        </button>
        <button
          onClick={() => setTab('rules')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 -mb-px ${
            tab === 'rules'
              ? 'border-[#342c25] text-[#2c2723]'
              : 'border-transparent text-[#988e83] hover:text-[#433c35]'
          }`}
        >
          Règles ({rules?.length ?? 0})
        </button>
      </div>

      {tab === 'list' && (
        <>
          <div className="flex flex-wrap gap-3 mb-4">
            <input
              type="search"
              placeholder="Rechercher commande, vendeur, règle…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:w-full sm:w-auto sm:min-w-[240px] focus:outline-none focus:border-[#a38a6c]"
            />
            <span className="text-xs text-[#9a9085] self-center ml-auto">
              {filteredCommissions.length} commission{filteredCommissions.length > 1 ? 's' : ''}
            </span>
          </div>
          {loadingList ? (
            <div className="text-sm text-[#92877c]">Chargement…</div>
          ) : (
            <DataTable
              columns={commissionCols}
              rows={filteredCommissions}
              keyExtractor={(c) => c.id}
              emptyText="Aucune commission enregistrée."
            />
          )}
        </>
      )}

      {tab === 'rules' && (
        <>
          {loadingRules ? (
            <div className="text-sm text-[#92877c]">Chargement…</div>
          ) : (
            <DataTable
              columns={ruleCols}
              rows={rules ?? []}
              keyExtractor={(r) => r.id}
              emptyText="Aucune règle."
            />
          )}
        </>
      )}

      {/* Modal règle */}
      <Modal
        open={!!ruleForm}
        title={ruleForm?.id ? 'Modifier la règle' : 'Nouvelle règle'}
        onClose={() => setRuleForm(null)}
        footer={
          <>
            <button
              onClick={() => setRuleForm(null)}
              className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
            >
              Annuler
            </button>
            <button
              disabled={!ruleForm?.name?.trim() || saveRule.isPending}
              onClick={() => ruleForm && saveRule.mutate(ruleForm)}
              className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold font-semibold disabled:opacity-50"
            >
              {saveRule.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </>
        }
      >
        {ruleForm && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="flex flex-col gap-1">
              Nom *
              <input
                value={ruleForm.name ?? ''}
                onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1">
              Type
              <select
                value={ruleForm.rule_type ?? 'percent'}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, rule_type: e.target.value as 'percent' | 'fixed' })
                }
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              >
                <option value="percent">Pourcentage</option>
                <option value="fixed">Montant fixe</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              Taux (%) — si pourcentage
              <input
                type="number"
                step="0.01"
                value={ruleForm.rate_percent ?? '0'}
                onChange={(e) => setRuleForm({ ...ruleForm, rate_percent: e.target.value })}
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1">
              Montant fixe — si fixe
              <input
                type="number"
                step="0.01"
                value={ruleForm.fixed_amount ?? '0'}
                onChange={(e) => setRuleForm({ ...ruleForm, fixed_amount: e.target.value })}
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1">
              Priorité
              <input
                type="number"
                value={ruleForm.priority ?? 0}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, priority: Number(e.target.value) })
                }
                className="border border-[#e8e0d6] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex items-center gap-2 col-span-2">
              <input
                type="checkbox"
                checked={ruleForm.is_active ?? true}
                onChange={(e) => setRuleForm({ ...ruleForm, is_active: e.target.checked })}
              />
              Règle active
            </label>
          </div>
        )}
      </Modal>

      {/* Modal suppression */}
      <Modal
        open={!!deletingRule}
        title="Supprimer la règle"
        onClose={() => setDeletingRule(null)}
        footer={
          <>
            <button
              onClick={() => setDeletingRule(null)}
              className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
            >
              Annuler
            </button>
            <button
              disabled={deleteRule.isPending}
              onClick={() => deletingRule && deleteRule.mutate(deletingRule.id)}
              className="bg-[#a46a62] text-white! rounded-lg px-4 py-2 text-xs disabled:opacity-50"
            >
              {deleteRule.isPending ? 'Suppression…' : 'Supprimer'}
            </button>
          </>
        }
      >
        <p className="text-sm">
          Supprimer définitivement <strong>{deletingRule?.name}</strong> ?
          Les commissions déjÃ  calculées ne sont pas affectées.
        </p>
      </Modal>
    </div>
  )
}
