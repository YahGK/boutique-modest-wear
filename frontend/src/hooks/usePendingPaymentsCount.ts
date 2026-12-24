import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'

interface PendingStats {
  count: number
  pending: number
  total: number
}

export function usePendingPaymentsCount(): number {
  const { data } = useQuery<PendingStats>({
    queryKey: ['admin-payments-stats'],
    queryFn: async () => {
      const { data } = await api.get('/admin/payments/proofs/pending-count/')
      return data as PendingStats
    },
    refetchInterval: 60000,
    refetchOnWindowFocus: true,
    staleTime: 30000,
  })
  return data?.count ?? 0
}
