// Types align?s sur les r?ponses du backend Django

export type ThemeKey =
  | 'femme'
  | 'homme'
  | 'enfant'
  | 'accessoire'
  | 'cosmetique_naturel'
  | 'cosmetique_industriel'

export interface Category {
  id: number
  name: string
  slug: string
  description: string
  image: string | null
  parent: number | null
  order: number
  theme: ThemeKey
  theme_display: string
}

export interface Product {
  id: number
  name: string
  slug: string
  short_description: string
  genre: 'homme' | 'femme' | 'enfant' | 'mixte'
  theme: ThemeKey
  theme_display: string
  origin: '' | 'naturel' | 'industriel'
  origin_display: string
  base_price: string
  promo_price: string | null
  effective_price: string
  main_image: string | null
  in_stock: boolean
  is_featured: boolean
  is_child_size: boolean
  child_age_min: number | null
  child_age_max: number | null
  categories: Category[]
  rating_avg: number | null
  rating_count: number
  created_at: string
  seller_name?: string | null
  seller_slug?: string | null
  seller_logo?: string | null
  is_platform?: boolean
}

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface ThemeInfo {
  value: ThemeKey
  label: string
  count: number
}

export interface User {
  id: number
  email: string
  username: string
  role: 'client' | 'vendeur' | 'manager' | 'admin' | 'super_admin'
  phone: string
  email_verified: boolean
  is_suspended: boolean
}
