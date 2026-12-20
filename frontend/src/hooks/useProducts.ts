import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import type { Paginated, Product, Category, ThemeInfo, ThemeKey } from '../lib/types'

export function useProductsByTheme(theme: ThemeKey) {
  return useQuery({
    queryKey: ['products', theme],
    queryFn: async () => {
      const { data } = await api.get<Paginated<Product>>(
        `/products/?theme=${theme}&page_size=8`
      )
      return data
    },
  })
}

export function useCategoriesByTheme(theme: ThemeKey) {
  return useQuery({
    queryKey: ['categories', theme],
    queryFn: async () => {
      const { data } = await api.get<Category[]>(`/products/categories/?theme=${theme}`)
      return data
    },
  })
}

export function useThemes() {
  return useQuery({
    queryKey: ['themes'],
    queryFn: async () => {
      const { data } = await api.get<ThemeInfo[]>('/products/themes/')
      return data
    },
  })
}
