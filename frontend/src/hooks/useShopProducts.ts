import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import type { Product } from '../lib/types'

export interface ShopFilters {
  genre?: string
  theme?: string
  is_platform?: string
  category?: string
  occasion?: string
  sleeve?: string
  seller?: string
  size?: string
  color?: string
  price_min?: string
  price_max?: string
  search?: string
  ordering?: string
  page?: number
}

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export function useShopProducts(filters: ShopFilters) {
  return useQuery<Paginated<Product>>({
    queryKey: ['shop-products', filters],
    queryFn: async () => {
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== '' && v !== null) {
          params.set(k, String(v))
        }
      })
      const qs = params.toString()
      const { data } = await api.get<Paginated<Product>>(
        `/products/${qs ? '?' + qs : ''}`
      )
      return data
    },
  })
}