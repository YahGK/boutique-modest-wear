import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'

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

interface Subscription {
  id: number
  plan: number
  plan_name: string | null
  plan_price: string | null
  started_at: string
  expires_at: string
  status: string
  auto_renew: boolean
  cancelled_at: string | null
}

interface SubscriptionData {
  active: Subscription | null
  plans: Plan[]
}

export function SellerSubscription() {
  const qc = useQueryClient()

  const { data, isLoading } = useQuery<SubscriptionData>({
    queryKey: ['seller-subscription'],
    queryFn: async () => (await api.get('/seller/subscription/')).data,
  })

  const subscribeMutation = useMutation({
    mutationFn: async (planId: number) =>
      (await api.post('/seller/subscription/subscribe/', { plan_id: planId })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-subscription'] })
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] })
    },
  })

  if (isLoading) {
    return <div className="text-sm text-[#6B7F73] py-10 text-center">Chargement...</div>
  }
  if (!data) return null

  const active = data.active
  const isActive = active && active.status === 'active'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl text-[#1B2B22]">Abonnement</h1>
        <p className="text-sm text-[#6B7F73] mt-1">
          Gérez votre formule pour débloquer plus de fonctionnalités.
        </p>
      </div>

      {isActive && active ? (
        <div className="bg-gradient-to-br from-[#1F4D3A] to-[#2E6B4F] text-white rounded-3xl p-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs uppercase tracking-widest opacity-80 mb-1">
                Formule active
              </div>
              <h2 className="font-serif text-3xl mb-2 text-white">{active.plan_name}</h2>
              <div className="text-2xl font-bold text-white">
                {fmtEUR(active.plan_price ?? '0')}
              </div>
              <div className="text-xs opacity-90 mt-1">
                Expire le {fmtDate(active.expires_at)}
              </div>
            </div>
            <div className="text-5xl opacity-30">▣</div>
          </div>
          <div className="mt-4 pt-4 border-t border-white/20 flex items-center gap-6 text-sm flex-wrap">
            <div>
              <span className="opacity-80">Début : </span>
              {fmtDate(active.started_at)}
            </div>
            <div>
              <span className="opacity-80">Fin : </span>
              {fmtDate(active.expires_at)}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#F6F0E4] border border-[#E6D4B8] rounded-3xl p-6 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-white grid place-items-center text-2xl text-[#997448] shrink-0">
            ⚠
          </div>
          <div>
            <strong className="block text-[#1B2B22]">Aucun abonnement actif</strong>
            <p className="text-sm text-[#6B7F73] mt-1">
              Souscrivez un plan ci-dessous pour débloquer toutes les fonctionnalités.
            </p>
          </div>
        </div>
      )}

      <div>
        <h2 className="font-serif text-2xl text-[#1B2B22] mb-4">Nos formules</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {data.plans.map((plan) => {
            const isCurrent = active?.plan === plan.id && active?.status === 'active'
            const isFree = Number(plan.price) === 0
            return (
              <div
                key={plan.id}
                className={`bg-white border-2 rounded-3xl p-5 flex flex-col ${
                  isCurrent ? 'border-[#1F4D3A] shadow-lg' : 'border-[#E3EFE8]'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-serif text-2xl text-[#1B2B22]">{plan.name}</h3>
                  {isCurrent && (
                    <span className="bg-[#1F4D3A] text-white text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider">
                      Actuel
                    </span>
                  )}
                </div>
                {plan.description && (
                  <p className="text-xs text-[#6B7F73] mb-4">{plan.description}</p>
                )}
                <div className="mb-4">
                  <span className="font-sans text-3xl font-extrabold text-[#1B2B22]">
                    {isFree ? '0 FDJ' : fmtEUR(plan.price)}
                  </span>
                  {!isFree && (
                    <span className="text-xs text-[#6B7F73] ml-1">
                      / {plan.duration_days === 30 ? 'mois' : plan.duration_days + 'j'}
                    </span>
                  )}
                  {isFree && (
                    <span className="text-xs text-[#6B7F73] ml-1">pour toujours</span>
                  )}
                </div>
                <ul className="space-y-2 mb-6 flex-1">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-[#3C5547]">
                      <span className="text-[#3B8263] font-bold">✓</span>
                      <span>{f}</span>
                    </li>
                  ))}
                  <li className="flex items-start gap-2 text-sm text-[#3C5547]">
                    <span className="text-[#3B8263] font-bold">✓</span>
                    <span>Jusqu'à {plan.max_products} produits</span>
                  </li>
                </ul>
                <button
                  onClick={() => subscribeMutation.mutate(plan.id)}
                  disabled={isCurrent || subscribeMutation.isPending}
                  className={`w-full py-2.5 rounded-xl text-sm font-semibold transition ${
                    isCurrent
                      ? 'bg-[#EAF2ED] text-[#1F4D3A] cursor-not-allowed'
                      : 'bg-[#1F4D3A] text-white hover:bg-[#163829] disabled:opacity-60'
                  }`}
                >
                  {isCurrent
                    ? 'Votre formule actuelle'
                    : subscribeMutation.isPending
                    ? 'Souscription...'
                    : 'Souscrire'}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {subscribeMutation.isSuccess && (
        <div className="bg-[#EAF2ED] border border-[#D0E1D7] rounded-2xl p-4 text-sm text-[#1F4D3A]">
          ✓ Votre abonnement a été activé.
        </div>
      )}
      {subscribeMutation.isError && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-800">
          Erreur lors de la souscription. Réessayez.
        </div>
      )}
    </div>
  )
}