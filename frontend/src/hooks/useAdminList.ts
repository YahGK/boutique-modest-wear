import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'

export function useAdminList<T = any>(endpoint: string, params?: Record<string, any>) {
  return useQuery<{ results: T[]; count: number } | T[]>({
    queryKey: ['admin-list', endpoint, params],
    queryFn: async () => {
      const qs = params
        ? '?' + new URLSearchParams(
            Object.entries(params).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])
          ).toString()
        : ''
      const { data } = await api.get(`${endpoint}${qs}`)
      return data
    },
    staleTime: 15_000,
  })
}

export function unwrapList<T>(data: { results: T[]; count: number } | T[] | undefined): T[] {
  if (!data) return []
  if (Array.isArray(data)) return data
  return data.results ?? []
}