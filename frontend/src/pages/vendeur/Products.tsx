import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { StatusPill } from '../../components/admin/StatusPill'
import { ProductFormModal } from './ProductFormModal'

interface Product {
  id: number
  name: string
  slug: string
  description: string
  short_description: string
  genre: string
  sleeve: string
  base_price: string
  promo_price: string | null
  requires_measurements: boolean
  is_child_size: boolean
  child_age_min: number | null
  child_age_max: number | null
  is_active: boolean
  is_featured: boolean
  moderation_status: string
  rejection_reason: string
  images: Array<{ id: number; image: string; image_url: string; alt_text: string; is_main: boolean; order: number }>
  variants: Array<{ id: number; size_name: string; color_name: string; stock: number }>
  created_at: string
  updated_at: string
}

const FILTERS = [
  { value: '', label: 'Tous' },
  { value: 'pending', label: 'En attente' },
  { value: 'approved', label: 'Publiés' },
  { value: 'rejected', label: 'Refusés' },
  { value: 'draft', label: 'Brouillons' },
  { value: 'suspended', label: 'Suspendus' },
]

export function SellerProducts() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ['seller-products', filter, search],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (filter) params.set('status', filter)
      if (search) params.set('q', search)
      const qs = params.toString()
      const { data } = await api.get(`/seller/products/${qs ? '?' + qs : ''}`)
      return data
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/seller/products/${id}/`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-products'] })
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] })
    },
  })

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }
  const openEdit = (p: Product) => {
    setEditing(p)
    setModalOpen(true)
  }
  const handleDelete = (p: Product) => {
    if (confirm(`Supprimer "${p.name}" ? (Le produit sera désactivé, pas effacé)`)) {
      deleteMutation.mutate(p.id)
    }
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="font-serif text-4xl text-[#2c2723]">Mes produits</h1>
          <p className="text-sm text-[#92877c] mt-1">
            Gérez votre catalogue. Chaque nouveau produit doit être validé par l'administration.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="bg-[#3a2925] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#5a3f36] whitespace-nowrap"
        >
          + Nouveau produit
        </button>
      </div>

      {/* Filtres */}
      <div className="bg-[#fffdfa] border border-[#eee8e0] rounded-xl p-4 mb-5 flex flex-wrap gap-3 items-center">
        <div className="flex gap-1 flex-wrap">
          {FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                filter === f.value
                  ? 'bg-[#3a2925] text-white border-[#3a2925]'
                  : 'bg-white text-[#433c35] border-[#e6ded4] hover:border-[#c6a87d]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex-1 min-w-[200px]">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher un produit..."
            className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#c6a87d] outline-none"
          />
        </div>
      </div>

      {/* Tableau */}
      <div className="bg-[#fffdfa] border border-[#eee8e0] rounded-xl overflow-hidden">
        {isLoading && (
          <div className="p-10 text-center text-sm text-[#92877c]">Chargement...</div>
        )}

        {!isLoading && (!products || products.length === 0) && (
          <div className="p-16 text-center">
            <div className="text-[#a69c91] text-sm mb-4">
              {search || filter ? 'Aucun produit ne correspond à votre recherche.' : 'Vous n\'avez aucun produit pour le moment.'}
            </div>
            {!search && !filter && (
              <button
                onClick={openCreate}
                className="bg-[#3a2925] text-white px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#5a3f36]"
              >
                Créer mon premier produit
              </button>
            )}
          </div>
        )}

        {!isLoading && products && products.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[10px] uppercase tracking-wider text-[#9a9085] border-b border-[#f0ebe5] bg-[#fbf7f2]">
                <tr>
                  <th className="text-left py-3 px-4 font-bold">Produit</th>
                  <th className="text-left py-3 px-4 font-bold">Statut</th>
                  <th className="text-left py-3 px-4 font-bold">Catégorie</th>
                  <th className="text-left py-3 px-4 font-bold">Prix</th>
                  <th className="text-left py-3 px-4 font-bold">Stock</th>
                  <th className="text-left py-3 px-4 font-bold">MAJ</th>
                  <th className="text-right py-3 px-4 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map(p => {
                  const totalStock = p.variants.reduce((s, v) => s + v.stock, 0)
                  return (
                    <tr key={p.id} className="border-b border-[#f2eee9] hover:bg-[#fdfbf8] last:border-0">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#fbf7f2] border border-[#eee8e0] shrink-0">
                            {p.images[0] ? (
                              <img
                                src={p.images[0].image_url}
                                alt={p.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full grid place-items-center text-[#c6a87d] text-lg">◇</div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <strong className="block text-sm text-[#433c35] truncate">{p.name}</strong>
                            <small className="block text-[10px] text-[#a69c91]">{p.genre} · {p.sleeve}</small>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <StatusPill status={p.moderation_status} gender="m" />
                        {p.moderation_status === 'rejected' && p.rejection_reason && (
                          <div className="text-[10px] text-red-600 mt-1 max-w-[200px]">
                            {p.rejection_reason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#71675e] text-xs">—</td>
                      <td className="py-3 px-4 font-semibold text-[#453d35]">
                        {fmtEUR(p.promo_price ?? p.base_price)}
                        {p.promo_price && (
                          <div className="text-[10px] text-[#a69c91] line-through">
                            {fmtEUR(p.base_price)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-xs font-semibold ${totalStock > 0 ? 'text-[#64745c]' : 'text-red-600'}`}>
                          {totalStock}
                        </span>
                        <div className="text-[10px] text-[#a69c91]">
                          {p.variants.length} variante{p.variants.length > 1 ? 's' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#71675e]">{fmtDate(p.updated_at)}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => openEdit(p)}
                          className="text-xs text-[#433c35] hover:text-[#c6a87d] border-b border-[#cbbba6] pb-0.5 mr-3"
                        >
                          Modifier
                        </button>
                        <button
                          onClick={() => handleDelete(p)}
                          className="text-xs text-red-600 hover:text-red-800 border-b border-red-300 pb-0.5"
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {modalOpen && (
        <ProductFormModal
          product={editing}
          onClose={() => {
            setModalOpen(false)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}