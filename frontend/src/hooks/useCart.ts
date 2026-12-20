import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../lib/api'

export interface CartItem {
  id: number
  product_slug: string
  product_name: string
  variant: number
  variant_label: string
  quantity: number
  unit_price: string
  line_total: string
  measurements: Record<string, unknown>
  added_at: string
}

export interface Cart {
  id: number
  items: CartItem[]
  subtotal: string
  total_items: number
  updated_at: string
}

export function useCart() {
  return useQuery<Cart>({
    queryKey: ['cart'],
    queryFn: async () => (await api.get('/cart/')).data,
    staleTime: 30_000,
  })
}

export function useAddToCart() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      product_slug: string
      variant_id: number
      quantity: number
      measurements?: Record<string, unknown>
    }) => (await api.post('/cart/items/', payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cart'] })
      qc.invalidateQueries({ queryKey: ['seller-notifs-count'] })
    },
  })
}

export function useUpdateCartItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (args: { id: number; quantity: number }) =>
      (await api.patch(`/cart/items/${args.id}/`, { quantity: args.quantity })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cart'] }),
  })
}

export function useDeleteCartItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => (await api.delete(`/cart/items/${id}/`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cart'] }),
  })
}

export function useValidateCoupon() {
  return useMutation({
    mutationFn: async (payload: {
      code: string
      subtotal: number
      genres?: string[]
    }) => (await api.post('/promotions/coupons/validate/', payload)).data,
  })
}