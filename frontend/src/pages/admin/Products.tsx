import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useRef, useState } from 'react'
import api from '../../lib/api'
import { fmtEUR, fmtDate } from '../../lib/adminHelpers'
import { PageHeader } from '../../components/admin/PageHeader'
import { DataTable, type Column } from '../../components/admin/DataTable'
import { StatusPill } from '../../components/admin/StatusPill'
import { Modal } from '../../components/admin/Modal'

interface ProductImage {
  id: number
  image: string
  image_url: string | null
  alt_text: string
  is_main: boolean
  order: number
}

interface HistoryEntry {
  id: number
  from_status: string
  to_status: string
  changed_by_email?: string | null
  note: string
  created_at: string
}

interface Product {
  id: number
  name: string
  slug: string
  base_price: string
  promo_price: string | null
  moderation_status: string
  rejection_reason: string
  seller: number | null
  seller_name: string | null
  approved_at: string | null
  created_at: string
  history?: HistoryEntry[]
  description?: string
  genre?: string
  sleeve?: string
  images?: ProductImage[]
}

interface Seller {
  id: number
  commercial_name: string
}

interface ProductForm {
  id?: number
  name: string
  slug: string
  description: string
  genre: string
  sleeve: string
  base_price: string
  promo_price: string
  seller: number | ''
  moderation_status: string
}

const EMPTY_FORM: ProductForm = {
  name: '', slug: '', description: '',
  genre: 'femme', sleeve: 'longue',
  base_price: '0', promo_price: '',
  seller: '', moderation_status: 'pending',
}

const GENRE_OPTIONS = [
  { value: 'homme', label: 'Homme' },
  { value: 'femme', label: 'Femme' },
  { value: 'enfant', label: 'Enfant' },
  { value: 'mixte', label: 'Mixte' },
]
const SLEEVE_OPTIONS = [
  { value: 'courte', label: 'Courte' },
  { value: 'longue', label: 'Longue' },
  { value: '3/4', label: '3/4' },
  { value: 'sans', label: 'Sans manches' },
  { value: 'na', label: 'Non applicable' },
]
const STATUS_OPTIONS = [
  { value: 'draft', label: 'Brouillon' },
  { value: 'pending', label: 'En attente' },
  { value: 'in_review', label: 'En examen' },
  { value: 'approved', label: 'Approuve' },
  { value: 'rejected', label: 'Refuse' },
  { value: 'suspended', label: 'Suspendu' },
  { value: 'archived', label: 'Archive' },
]

function resolveImg(url: string | null | undefined): string {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return url
}

export function AdminProducts() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [detailId, setDetailId] = useState<number | null>(null)
  const [form, setForm] = useState<ProductForm | null>(null)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)
  const [pendingImages, setPendingImages] = useState<File[]>([])
  const [pendingPreviews, setPendingPreviews] = useState<string[]>([])
  const [markedForDelete, setMarkedForDelete] = useState<Set<number>>(new Set())
  const fileRefDetail = useRef<HTMLInputElement>(null)
  const fileRefForm = useRef<HTMLInputElement>(null)

  const { data, isLoading } = useQuery<Product[]>({
    queryKey: ['admin-products'],
    queryFn: async () => {
      const r = await api.get('/admin/product-moderation/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const { data: detail } = useQuery<Product>({
    queryKey: ['admin-product-detail', detailId],
    queryFn: async () => (await api.get(`/admin/products/${detailId}/`)).data,
    enabled: detailId !== null,
  })

  const { data: sellers } = useQuery<Seller[]>({
    queryKey: ['admin-sellers-lite'],
    queryFn: async () => {
      const r = await api.get('/admin/sellers/list/')
      return Array.isArray(r.data) ? r.data : r.data?.value ?? []
    },
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-products'] })
    qc.invalidateQueries({ queryKey: ['admin-moderation'] })
    qc.invalidateQueries({ queryKey: ['admin-product-detail', detailId] })
    qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
  }

  const closeForm = () => {
    pendingPreviews.forEach((u) => URL.revokeObjectURL(u))
    setPendingImages([])
    setPendingPreviews([])
    setMarkedForDelete(new Set())
    setEditingProduct(null)
    setForm(null)
  }

  const save = useMutation({
    mutationFn: async (f: ProductForm) => {
      const payload: any = {
        name: f.name,
        slug: f.slug,
        description: f.description,
        genre: f.genre,
        sleeve: f.sleeve,
        base_price: f.base_price,
        promo_price: f.promo_price || null,
        seller: f.seller || null,
        moderation_status: f.moderation_status,
      }
      let product: Product
      if (f.id) {
        product = (await api.patch(`/admin/products/${f.id}/`, payload)).data
      } else {
        product = (await api.post('/admin/products/', payload)).data
      }

      const failures: string[] = []

      // 1. Supprimer les images marquees
      for (const imgId of Array.from(markedForDelete)) {
        try {
          await api.delete(`/admin/products/${product.id}/images/${imgId}/`)
        } catch {
          failures.push(`Suppression image #${imgId} echouee`)
        }
      }

      // 2. Uploader les nouvelles images
      for (const file of pendingImages) {
        try {
          const fd = new FormData()
          fd.append('image', file)
          fd.append('alt_text', product.name)
          await api.post(`/admin/products/${product.id}/images/`, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          })
        } catch {
          failures.push(file.name)
        }
      }

      return { product, failures, uploadedCount: pendingImages.length, deletedCount: markedForDelete.size }
    },
    onSuccess: ({ failures, uploadedCount, deletedCount }) => {
      invalidate()
      closeForm()
      if (failures.length > 0) {
        alert(`Produit enregistre. ${failures.length} operation(s) echouee(s) : ${failures.join(', ')}`)
      } else if (uploadedCount > 0 || deletedCount > 0) {
        const parts: string[] = []
        if (uploadedCount > 0) parts.push(`${uploadedCount} image(s) ajoutee(s)`)
        if (deletedCount > 0) parts.push(`${deletedCount} image(s) supprimee(s)`)
        setTimeout(() => alert(`Produit enregistre : ${parts.join(', ')}.`), 50)
      }
    },
    onError: (e: any) => {
      const d = e?.response?.data
      let msg = "Erreur lors de l'enregistrement"
      if (d && typeof d === 'object') {
        msg = Object.entries(d).map(([k, v]) => `${k} : ${Array.isArray(v) ? v.join(', ') : v}`).join(' • ')
      }
      alert(msg)
    },
  })

  const remove = useMutation({
    mutationFn: async (id: number) => { await api.delete(`/admin/products/${id}/`) },
    onSuccess: () => { invalidate(); setDeleting(null) },
  })

  const uploadImageDetail = useMutation({
    mutationFn: async ({ productId, file }: { productId: number; file: File }) => {
      const fd = new FormData()
      fd.append('image', file)
      fd.append('alt_text', '')
      const r = await api.post(`/admin/products/${productId}/images/`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return r.data
    },
    onSuccess: () => invalidate(),
    onError: (e: any) => alert(e?.response?.data?.detail || "Erreur d'upload"),
  })

  const deleteImage = useMutation({
    mutationFn: async ({ productId, imageId }: { productId: number; imageId: number }) => {
      await api.delete(`/admin/products/${productId}/images/${imageId}/`)
    },
    onSuccess: () => invalidate(),
  })

  const products = useMemo(() => {
    if (!data) return []
    let list = data
    if (statusFilter) list = list.filter((p) => p.moderation_status === statusFilter)
    if (search) {
      const q = search.toLowerCase()
      list = list.filter((p) => `${p.name} ${p.seller_name ?? ''} ${p.slug}`.toLowerCase().includes(q))
    }
    return list
  }, [data, search, statusFilter])

  const openCreate = () => {
    pendingPreviews.forEach((u) => URL.revokeObjectURL(u))
    setPendingImages([])
    setPendingPreviews([])
    setMarkedForDelete(new Set())
    setEditingProduct(null)
    setForm(EMPTY_FORM)
  }

  const openEdit = (p: Product) => {
    pendingPreviews.forEach((u) => URL.revokeObjectURL(u))
    setPendingImages([])
    setPendingPreviews([])
    setMarkedForDelete(new Set())
    setEditingProduct(p)
    setForm({
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description ?? '',
      genre: p.genre ?? 'femme',
      sleeve: p.sleeve ?? 'longue',
      base_price: p.base_price,
      promo_price: p.promo_price ?? '',
      seller: p.seller ?? '',
      moderation_status: p.moderation_status,
    })
  }

  const handleFormFiles = (files: FileList | null) => {
    if (!files) return
    Array.from(files).forEach((f) => {
      const url = URL.createObjectURL(f)
      setPendingImages((prev) => [...prev, f])
      setPendingPreviews((prev) => [...prev, url])
    })
  }

  const removePending = (i: number) => {
    URL.revokeObjectURL(pendingPreviews[i])
    setPendingImages((prev) => prev.filter((_, idx) => idx !== i))
    setPendingPreviews((prev) => prev.filter((_, idx) => idx !== i))
  }

  const toggleMarkForDelete = (imgId: number) => {
    setMarkedForDelete((prev) => {
      const next = new Set(prev)
      if (next.has(imgId)) next.delete(imgId)
      else next.add(imgId)
      return next
    })
  }

  const columns: Column<Product>[] = [
    {
      key: 'thumb', label: 'Img',
      render: (p) => {
        const first = p.images && p.images.length > 0 ? p.images.find((i) => i.is_main) ?? p.images[0] : null
        return first?.image_url ? (
          <img src={resolveImg(first.image_url)} alt="" className="w-10 h-10 object-cover rounded border border-[#eee8e0]" />
        ) : (
          <div className="w-10 h-10 rounded border border-dashed border-[#e8e0d6] bg-[#faf8f4] grid place-items-center text-[10px] text-[#a69c91]">—</div>
        )
      },
    },
    {
      key: 'name', label: 'Produit',
      render: (p) => (
        <div>
          <strong className="text-[#433c35]">{p.name}</strong>
          <div className="text-[10px] text-[#a69c91]">/{p.slug}</div>
        </div>
      ),
    },
    { key: 'seller', label: 'Boutique', render: (p) => p.seller_name ?? '-' },
    {
      key: 'price', label: 'Prix',
      render: (p) => (
        <div>
          <strong>{fmtEUR(p.base_price)}</strong>
          {p.promo_price && <div className="text-[10px] text-[#a26862]">promo {fmtEUR(p.promo_price)}</div>}
        </div>
      ),
    },
    { key: 'status', label: 'Moderation', render: (p) => <StatusPill status={p.moderation_status} /> },
    { key: 'created', label: 'Cree le', render: (p) => fmtDate(p.created_at) },
    {
      key: 'actions', label: 'Actions',
      render: (p) => (
        <div className="flex gap-1.5">
          <button onClick={() => setDetailId(p.id)} className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]">Details</button>
          <button onClick={() => openEdit(p)} className="border border-[#ece6de] bg-white text-[#877968] rounded px-2 py-1 text-[10px] hover:bg-[#f5f0e8]">Modifier</button>
          <button onClick={() => setDeleting(p)} className="border border-[#f0dfdc] bg-[#f8efed] text-[#a46a62] rounded px-2 py-1 text-[10px] hover:opacity-80">Suppr.</button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Produits"
        subtitle="Tous les produits de la marketplace."
        actions={
          <button onClick={openCreate} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold">
            + Nouveau produit
          </button>
        }
      />

      <div className="flex flex-wrap gap-3 mb-4">
        <input type="search" placeholder="Rechercher un produit, une boutique..." value={search} onChange={(e) => setSearch(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa] w-full sm:w-auto sm:min-w-[240px]" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-[#e8e0d6] rounded-lg px-3 py-2 text-xs bg-[#fffdfa]">
          <option value="">Tous les statuts</option>
          {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <span className="text-xs text-[#9a9085] self-center ml-auto">{products.length} produit{products.length > 1 ? 's' : ''}</span>
      </div>

      {isLoading ? <div className="text-sm text-[#92877c]">Chargement...</div> : (
        <DataTable columns={columns} rows={products} keyExtractor={(p) => p.id} emptyText="Aucun produit." />
      )}

      <Modal
        open={detailId !== null}
        title={detail?.name ?? ''}
        onClose={() => setDetailId(null)}
        footer={<button onClick={() => setDetailId(null)} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold">Fermer</button>}
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div><div className="text-[#988e83]">Statut</div><StatusPill status={detail.moderation_status} /></div>
              <div><div className="text-[#988e83]">Boutique</div><strong>{detail.seller_name ?? '-'}</strong></div>
              <div><div className="text-[#988e83]">Prix de base</div><strong>{fmtEUR(detail.base_price)}</strong></div>
              {detail.promo_price && <div><div className="text-[#988e83]">Prix promo</div><strong>{fmtEUR(detail.promo_price)}</strong></div>}
            </div>

            {detail.description && (
              <div>
                <div className="text-[#988e83] text-xs mb-1">Description</div>
                <div className="bg-[#faf8f4] border border-[#f0ebe5] rounded p-3 text-xs whitespace-pre-wrap">{detail.description}</div>
              </div>
            )}

            {detail.rejection_reason && (
              <div>
                <div className="text-[#988e83] text-xs mb-1">Motif / note</div>
                <div className="bg-[#f8efed] text-[#a46a62] p-2 rounded text-xs">{detail.rejection_reason}</div>
              </div>
            )}

            <div>
              <div className="flex justify-between items-center mb-2">
                <div className="text-[#988e83] text-xs">Images ({detail.images?.length ?? 0})</div>
                <button
                  onClick={() => fileRefDetail.current?.click()}
                  disabled={uploadImageDetail.isPending}
                  className="border border-[#c9b8a3] bg-white rounded-lg px-3 py-1.5 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8] disabled:opacity-50"
                >
                  {uploadImageDetail.isPending ? 'Upload...' : '+ Ajouter une image'}
                </button>
                <input ref={fileRefDetail} type="file" accept="image/*" className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f && detailId) uploadImageDetail.mutate({ productId: detailId, file: f })
                    e.target.value = ''
                  }}
                />
              </div>

              {(!detail.images || detail.images.length === 0) ? (
                <div className="border border-dashed border-[#e8e0d6] rounded p-6 text-center text-xs text-[#a69c91]">
                  Aucune image.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {detail.images.map((img) => (
                    <div key={img.id} className="relative group border border-[#f0ebe5] rounded overflow-hidden bg-[#f5f0e8]">
                      <img src={resolveImg(img.image_url)} alt={img.alt_text} className="w-full h-24 object-cover" />
                      {img.is_main && <span className="absolute top-1 left-1 bg-[#342c25] text-white! text-[9px] px-1.5 py-0.5 rounded">Principale</span>}
                      <button
                        onClick={() => {
                          if (confirm('Supprimer cette image ?')) deleteImage.mutate({ productId: detail.id, imageId: img.id })
                        }}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/90 text-[#a46a62] text-xs grid place-items-center opacity-0 group-hover:opacity-100 transition"
                      >×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!form}
        title={form?.id ? 'Modifier le produit' : 'Nouveau produit'}
        onClose={closeForm}
        footer={
          <>
            <button onClick={closeForm} className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]">Annuler</button>
            <button disabled={!form?.name?.trim() || !form?.slug?.trim() || save.isPending} onClick={() => form && save.mutate(form)} className="bg-[#342c25] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
              {save.isPending ? 'Enregistrement...' : (pendingImages.length + markedForDelete.size) > 0
                ? `Enregistrer (${pendingImages.length} + / ${markedForDelete.size} -)`
                : 'Enregistrer'}
            </button>
          </>
        }
      >
        {form && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="flex flex-col gap-1 col-span-2">Nom *<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
            <label className="flex flex-col gap-1 col-span-2">Slug *<input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2 font-mono" placeholder="mon-produit" /></label>
            <label className="flex flex-col gap-1 col-span-2">Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
            <label className="flex flex-col gap-1">Genre<select value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2">{GENRE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
            <label className="flex flex-col gap-1">Manches<select value={form.sleeve} onChange={(e) => setForm({ ...form, sleeve: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2">{SLEEVE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
            <label className="flex flex-col gap-1">Prix de base (EUR) *<input type="number" step="0.01" value={form.base_price} onChange={(e) => setForm({ ...form, base_price: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
            <label className="flex flex-col gap-1">Prix promo (EUR)<input type="number" step="0.01" value={form.promo_price} onChange={(e) => setForm({ ...form, promo_price: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2" /></label>
            <label className="flex flex-col gap-1">Boutique<select value={form.seller} onChange={(e) => setForm({ ...form, seller: e.target.value ? Number(e.target.value) : '' })} className="border border-[#e8e0d6] rounded-lg px-3 py-2">
              <option value="">- Aucune -</option>
              {(sellers ?? []).map((s) => <option key={s.id} value={s.id}>{s.commercial_name}</option>)}
            </select></label>
            <label className="flex flex-col gap-1">Statut moderation<select value={form.moderation_status} onChange={(e) => setForm({ ...form, moderation_status: e.target.value })} className="border border-[#e8e0d6] rounded-lg px-3 py-2">{STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label>

            <div className="col-span-2 border-t border-[#f0ebe5] pt-4">
              <div className="text-[#776d63] font-semibold mb-2">Images</div>

              {/* Images existantes avec bouton supprimer */}
              {editingProduct?.images && editingProduct.images.length > 0 && (
                <div className="mb-3">
                  <div className="text-[10px] text-[#988e83] mb-1">
                    Images actuelles ({editingProduct.images.length}) — clique × pour marquer pour suppression
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {editingProduct.images.map((img) => {
                      const isMarked = markedForDelete.has(img.id)
                      return (
                        <div
                          key={img.id}
                          className={`relative border rounded overflow-hidden ${
                            isMarked ? 'border-red-500 opacity-50' : 'border-[#f0ebe5]'
                          }`}
                        >
                          <img src={resolveImg(img.image_url)} alt="" className="w-full h-16 object-cover" />
                          {img.is_main && !isMarked && (
                            <span className="absolute top-0.5 left-0.5 bg-[#342c25] text-white! text-[8px] px-1 rounded">★</span>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleMarkForDelete(img.id)}
                            className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-white/90 text-[#a46a62] text-xs font-bold grid place-items-center hover:bg-white"
                            title={isMarked ? 'Annuler la suppression' : 'Marquer pour suppression'}
                          >
                            {isMarked ? '↺' : '×'}
                          </button>
                          {isMarked && (
                            <div className="absolute bottom-0 left-0 right-0 bg-red-600 text-white text-[8px] text-center py-0.5 font-bold">
                              SERA SUPPRIMEE
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Nouvelles images */}
              <div className="flex items-center gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => fileRefForm.current?.click()}
                  className="border border-[#c9b8a3] bg-white rounded-lg px-3 py-1.5 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]"
                >
                  + Ajouter des images
                </button>
                <input
                  ref={fileRefForm}
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => { handleFormFiles(e.target.files); e.target.value = '' }}
                />
                {pendingImages.length > 0 && (
                  <span className="text-[10px] text-[#64745c] font-semibold">
                    {pendingImages.length} à uploader
                  </span>
                )}
                {markedForDelete.size > 0 && (
                  <span className="text-[10px] text-[#a46a62] font-semibold">
                    {markedForDelete.size} à supprimer
                  </span>
                )}
              </div>

              {pendingImages.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {pendingImages.map((file, i) => (
                    <div key={i} className="relative border border-[#f0ebe5] rounded overflow-hidden group">
                      <img src={pendingPreviews[i]} alt={file.name} className="w-full h-16 object-cover" />
                      <button
                        type="button"
                        onClick={() => removePending(i)}
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-white/90 text-[#a46a62] text-xs font-bold grid place-items-center"
                      >×</button>
                      <div className="text-[8px] truncate p-1 text-[#988e83]">{file.name}</div>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[10px] text-[#a69c91] mt-2">
                {form.id
                  ? "Clique × sur une image existante pour la marquer pour suppression. Les nouvelles images seront ajoutees a l'enregistrement."
                  : "Les images seront uploadees automatiquement apres la creation du produit."}
              </p>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!deleting}
        title="Supprimer le produit"
        onClose={() => setDeleting(null)}
        footer={
          <>
            <button onClick={() => setDeleting(null)} className="border border-[#c9b8a3] bg-white rounded-lg px-4 py-2 text-xs font-semibold text-[#433c35] hover:bg-[#f5f0e8]">Annuler</button>
            <button disabled={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)} className="bg-[#a46a62] text-white! rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50">
              {remove.isPending ? 'Suppression...' : 'Supprimer'}
            </button>
          </>
        }
      >
        <p className="text-sm">Supprimer definitivement <strong>{deleting?.name}</strong> ?</p>
      </Modal>
    </div>
  )
}