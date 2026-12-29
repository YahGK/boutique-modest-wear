import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../lib/api'

export interface WishlistItem {
  id: number
  product: {
    id: number
    name: string
    slug: string
    short_description: string
    genre: string
    theme: string
    theme_display: string
    base_price: string
    promo_price: string | null
    effective_price: string
    main_image: string | null
    in_stock: boolean
    categories: Array<{ id: number; name: string; slug: string }>
    rating_avg: number | null
    rating_count: number
  }
  added_at: string
}

export function useWishlist(enabled = true) {
  return useQuery<WishlistItem[]>({
    queryKey: ['wishlist'],
    queryFn: async () => (await api.get('/wishlist/')).data,
    enabled,
  })
}

export function useAddToWishlist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (productSlug: string) =>
      (await api.post('/wishlist/', { product_slug: productSlug })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wishlist'] }),
  })
}

export function useRemoveFromWishlist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (productSlug: string) =>
      (await api.delete(`/wishlist/${productSlug}/`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wishlist'] }),
  })
}