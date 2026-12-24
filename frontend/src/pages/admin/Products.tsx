import { useState, useRef, useMemo, useEffect, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient, useQuery } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, inputCls, selectCls, textareaCls } from '../../components/admin/AdminFormField'
import { StatusPill } from '../../components/admin/StatusPill'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

// ─── Types ─────────────────────────────────────────────────
interface ProductImage {
  id: number
  image: string
  image_url?: string
  alt_text?: string
  is_main: boolean
  order?: number
}

interface Category { id: number; name: string; slug?: string }

interface Product {
  id: number
  name: string
  slug: string
  base_price: string
  effective_price?: string
  promo_price?: string | null
  moderation_status: string
  seller?: { commercial_name?: string }
  seller_name?: string
  main_image?: string
  images?: ProductImage[]
  categories?: Category[]
  categories_detail?: Array<{ id: number; name: string; slug?: string }>
  is_active?: boolean
  is_featured?: boolean
  genre?: string
  theme?: string
  description?: string
  created_at?: string
  created_by_email?: string | null
  owner_type?: 'platform' | 'vendor'
  can_delete?: boolean
  total_stock?: number
  in_stock?: boolean
  variants?: Array<{ id?: number; stock: number; is_active: boolean; size_name?: string; color_name?: string }>
}

interface ProductForm {
  name: string
  description: string
  base_price: string
  promo_price: string
  genre: string
  theme: string
  is_featured: boolean
  is_active: boolean
}

interface Toast { type: 'success' | 'error'; message: string }

// ─── Constantes ────────────────────────────────────────────
const EMPTY_FORM: ProductForm = {
  name: '', description: '', base_price: '', promo_price: '',
  genre: 'femme', theme: 'femme', is_featured: false, is_active: true,
}

const GENRES = ['femme', 'homme', 'enfant', 'mixte']
const THEMES = ['femme', 'homme', 'enfant', 'accessoire', 'cosmetique_naturel', 'cosmetique_industriel']
const PLATFORM_DEFAULT_NAME = 'Maison Modest'

const TABS = [
  { key: 'all', label: 'Tous' },
  { key: 'approved', label: 'Approuves' },
  { key: 'pending', label: 'En attente' },
  { key: 'rejected', label: 'Rejetes' },
  { key: 'suspended', label: 'Suspendus' },
  { key: 'archived', label: 'Archives' },
]

// ─── Helpers ───────────────────────────────────────────────
function isPlatformProduct(p: Product): boolean {
  if (p.owner_type) return p.owner_type === 'platform'
  const name = p.seller_name || p.seller?.commercial_name
  return !name || name === PLATFORM_DEFAULT_NAME
}

function canDeleteProduct(p: Product): boolean {
  if (typeof p.can_delete === 'boolean') return p.can_delete
  return isPlatformProduct(p)
}

function getSellerName(p: Product): string | null {
  if (isPlatformProduct(p)) return null
  return p.seller_name || p.seller?.commercial_name || null
}

function getOwnerLabel(p: Product): string {
  if (isPlatformProduct(p)) {
    return p.created_by_email ? `Admin (${p.created_by_email})` : 'Plateforme'
  }
  return p.seller_name || p.seller?.commercial_name || 'Vendeur'
}

function getProductStock(p: Product): number {
  if (typeof p.total_stock === 'number') return p.total_stock
  if (p.variants) return p.variants.filter(v => v.is_active).reduce((s, v) => s + (v.stock || 0), 0)
  return 0
}

function getMainImage(p: Product): string | undefined {
  if (p.main_image) return p.main_image
  const imgs = p.images || []
  const main = imgs.find(i => i.is_main) || imgs[0]
  return main?.image_url || (main?.image ? main.image : undefined)
}

function fmtDate(d?: string | null): string {
  if (!d) return '-'
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}

function fmtFDJ(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return '-'
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (isNaN(n)) return String(v)
  return `${n.toFixed(2)} FDJ`
}

function pillStatus(p: Product): string {
  if (p.is_active === false) return 'archived'
  return p.moderation_status
}

// ─── Sous-composant bouton icone ────────────────────────────
function IconButton({
  onClick, title, danger, disabled, children,
}: { onClick: () => void; title: string; danger?: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`inline-flex items-center justify-center w-8 h-8 border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
        danger
          ? 'border-red-200 text-red-600 hover:border-red-600 hover:bg-red-50'
          : 'border-line text-muted hover:border-ink hover:text-ink hover:bg-surface-alt'
      }`}
    >
      {children}
    </button>
  )
}

// ─── Composant principal ────────────────────────────────────
export function AdminProducts() {
  const qc = useQueryClient()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState<string>('all')
  const [showFilters, setShowFilters] = useState(false)

  // Filtres
  const [search, setSearch] = useState('')
  const [sourceFilter, setSourceFilter] = useState<'all' | 'plateforme' | 'vendeur'>('all')
  const [sellerFilter, setSellerFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [genreFilter, setGenreFilter] = useState('')
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [availFilter, setAvailFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())

  // Toast
  const [toast, setToast] = useState<Toast | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])
  const notify = (type: 'success' | 'error', message: string) => setToast({ type, message })

  // Form modal
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Images
  const [localImages, setLocalImages] = useState<ProductImage[]>([])
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [previewUrls, setPreviewUrls] = useState<string[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Suspend
  const [suspendTarget, setSuspendTarget] = useState<Product | null>(null)
  const [suspendReason, setSuspendReason] = useState('')
  const [suspending, setSuspending] = useState(false)

  // Delete single
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const [deleteReason, setDeleteReason] = useState('')
  const [deleting, setDeleting] = useState(false)

  // Bulk delete modal
  const [showBulkDelete, setShowBulkDelete] = useState(false)
  const [bulkWorking, setBulkWorking] = useState(false)

  // Bulk suspend modal
  const [showBulkSuspend, setShowBulkSuspend] = useState(false)
  const [bulkSuspendReason, setBulkSuspendReason] = useState('')
  const [bulkSuspending, setBulkSuspending] = useState(false)

  // View modal
  const [viewTarget, setViewTarget] = useState<Product | null>(null)

  // Data
  useEffect(() => {
    const sellerParam = searchParams.get('seller')
    if (sellerParam) {
      setSourceFilter('vendeur')
      setSellerFilter(sellerParam)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { data, isLoading, isError, error } = useAdminList<Product>('/admin/products/', {})
  const products = unwrapList<Product>(data)

  // Toutes les categories (pour le filtre catalogue)
  const { data: categoriesRaw } = useQuery({
    queryKey: ['admin-all-categories'],
    queryFn: async () => {
      const { data } = await api.get('/products/categories/')
      return data
    },
  })
  const allCategories: Category[] = Array.isArray(categoriesRaw)
    ? categoriesRaw
    : (categoriesRaw?.results || [])
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  // ─── Options dynamiques ────────────────────────────────
  const availableSellers = useMemo(() => {
    const set = new Set<string>()
    products.forEach(p => {
      const s = getSellerName(p)
      if (s) set.add(s)
    })
    return Array.from(set).sort()
  }, [products])

// ─── Filtrage combiné ────────────────────────────────────
  const filtered = useMemo(() => {
    let list = products

    if (tab === 'all') list = list.filter(p => p.is_active !== false)
    else if (tab === 'archived') list = list.filter(p => p.is_active === false)
    else list = list.filter(p => p.moderation_status === tab && p.is_active !== false)

    if (genreFilter) {
      list = list.filter(p => (p.genre || '') === genreFilter)
    }

    if (sourceFilter === 'plateforme') {
      list = list.filter(isPlatformProduct)
    } else if (sourceFilter === 'vendeur') {
      list = list.filter(p => !isPlatformProduct(p))
      if (sellerFilter) list = list.filter(p => getSellerName(p) === sellerFilter)
    }

    if (categoryFilter) {
      list = list.filter(p => (p.categories_detail || []).some(c => String(c.id) === categoryFilter))
    }

    const min = priceMin ? parseFloat(priceMin) : null
    const max = priceMax ? parseFloat(priceMax) : null
    if (min !== null || max !== null) {
      list = list.filter(p => {
        const price = parseFloat(p.effective_price || p.base_price || '0')
        if (min !== null && price < min) return false
        if (max !== null && price > max) return false
        return true
      })
    }

    if (availFilter === 'in_stock') {
      list = list.filter(p => p.in_stock !== false && getProductStock(p) > 0)
    } else if (availFilter === 'out_of_stock') {
      list = list.filter(p => p.in_stock === false || getProductStock(p) === 0)
    }

    if (dateFrom) {
      const fromDate = new Date(dateFrom); fromDate.setHours(0, 0, 0, 0)
      list = list.filter(p => p.created_at && new Date(p.created_at) >= fromDate)
    }
    if (dateTo) {
      const toDate = new Date(dateTo); toDate.setHours(23, 59, 59, 999)
      list = list.filter(p => p.created_at && new Date(p.created_at) <= toDate)
    }

    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.slug || '').toLowerCase().includes(q) ||
        String(p.id) === q ||
        (p.seller_name || '').toLowerCase().includes(q) ||
        (p.created_by_email || '').toLowerCase().includes(q)
      )
    }

    return list
  }, [products, tab, sourceFilter, sellerFilter, categoryFilter, priceMin, priceMax, availFilter, dateFrom, dateTo, search])

  const eligibleIds = useMemo(
    () => filtered.map(p => p.id),
    [filtered]
  )

  // Cleanup selection (retire IDs plus visibles)
  useEffect(() => {
    setSelectedIds(prev => {
      const visible = new Set(filtered.map(p => p.id))
      const next = new Set<number>()
      prev.forEach(id => { if (visible.has(id)) next.add(id) })
      return next
    })
  }, [filtered])

  const allEligibleSelected = eligibleIds.length > 0 && eligibleIds.every(id => selectedIds.has(id))
  const someSelected = selectedIds.size > 0

  const selectedProducts = useMemo(
    () => products.filter(p => selectedIds.has(p.id)),
    [products, selectedIds]
  )
  const canBulkDelete =
    selectedProducts.length > 0 && selectedProducts.every(canDeleteProduct)
  const canBulkSuspend = selectedProducts.some(
    p => p.is_active !== false && p.moderation_status !== 'suspended'
  )
  const filtersActive = !!(search || sourceFilter !== 'all' || sellerFilter || categoryFilter || priceMin || priceMax || availFilter !== 'all' || dateFrom || dateTo)

  const activeFilterCount =
    (sourceFilter !== 'all' ? 1 : 0) +
    (sellerFilter ? 1 : 0) +
    (categoryFilter ? 1 : 0) +
    (priceMin ? 1 : 0) +
    (priceMax ? 1 : 0) +
    (availFilter !== 'all' ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (genreFilter ? 1 : 0)

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onClear: () => void }> = []
    if (genreFilter) chips.push({ key: 'genre', label: `Genre : ${genreFilter}`, onClear: () => setGenreFilter('') })
    if (sourceFilter === 'plateforme') chips.push({ key: 'src', label: 'Source : Plateforme', onClear: () => setSourceFilter('all') })
    if (sourceFilter === 'vendeur') chips.push({ key: 'src', label: 'Source : Vendeurs', onClear: () => { setSourceFilter('all'); setSellerFilter('') } })
    if (sellerFilter) chips.push({ key: 'seller', label: `Vendeur : ${sellerFilter}`, onClear: () => setSellerFilter('') })
    if (categoryFilter) {
      const cat = allCategories.find(x => String(x.id) === categoryFilter)
      chips.push({ key: 'cat', label: `Categorie : ${cat?.name || categoryFilter}`, onClear: () => setCategoryFilter('') })
    }
    if (priceMin) chips.push({ key: 'pmin', label: `Prix >= ${priceMin}`, onClear: () => setPriceMin('') })
    if (priceMax) chips.push({ key: 'pmax', label: `Prix <= ${priceMax}`, onClear: () => setPriceMax('') })
    if (availFilter === 'in_stock') chips.push({ key: 'avail', label: 'En stock', onClear: () => setAvailFilter('all') })
    if (availFilter === 'out_of_stock') chips.push({ key: 'avail', label: 'Rupture', onClear: () => setAvailFilter('all') })
    if (dateFrom) chips.push({ key: 'df', label: `Depuis ${dateFrom}`, onClear: () => setDateFrom('') })
    if (dateTo) chips.push({ key: 'dt', label: `Jusqu'au ${dateTo}`, onClear: () => setDateTo('') })
    return chips
  }, [sourceFilter, sellerFilter, categoryFilter, priceMin, priceMax, availFilter, dateFrom, dateTo, allCategories, genreFilter])

  // ─── Actions ────────────────────────────────────────────
  const toggleSelectAll = () => {
    if (allEligibleSelected) {
      setSelectedIds(prev => {
        const next = new Set(prev)
        eligibleIds.forEach(id => next.delete(id))
        return next
      })
    } else {
      setSelectedIds(prev => {
        const next = new Set(prev)
        eligibleIds.forEach(id => next.add(id))
        return next
      })
    }
  }

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const resetFilters = () => {
    setSearch('')
    setSourceFilter('all')
    setSellerFilter('')
    setCategoryFilter('')
    setPriceMin('')
    setPriceMax('')
    setAvailFilter('all')
    setDateFrom('')
    setDateTo('')
  }

  // ─── Images ─────────────────────────────────────────────
  const resetImages = () => {
    previewUrls.forEach(u => URL.revokeObjectURL(u))
    setLocalImages([]); setUploadFiles([]); setPreviewUrls([])
  }

  const openCreate = () => {
    setEditing(null); setForm(EMPTY_FORM); resetImages(); setFormError(null); setShowForm(true)
  }

  const openEdit = async (p: Product) => {
    setEditing(p)
    setForm({
      name: p.name,
      description: p.description || '',
      base_price: p.base_price,
      promo_price: p.promo_price || '',
      genre: p.genre || 'femme',
      theme: p.theme || 'femme',
      is_featured: !!p.is_featured,
      is_active: p.is_active !== false,
    })
    resetImages(); setFormError(null); setShowForm(true)
    if (!p.images || p.images.length === 0) {
      try {
        const { data: detail } = await api.get(`/admin/products/${p.id}/`)
        if (detail.images) setLocalImages(detail.images)
      } catch { /* silent */ }
    } else {
      setLocalImages(p.images)
    }
  }

  const addFiles = (files: File[]) => {
    const images = files.filter(f => f.type.startsWith('image/'))
    if (images.length === 0) return
    setUploadFiles(prev => [...prev, ...images])
    const urls = images.map(f => URL.createObjectURL(f))
    setPreviewUrls(prev => [...prev, ...urls])
  }
  const onFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(e.target.files || []))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }
  const onDrop = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); addFiles(Array.from(e.dataTransfer.files)) }
  const removeUploadFile = (idx: number) => {
    URL.revokeObjectURL(previewUrls[idx])
    setUploadFiles(prev => prev.filter((_, i) => i !== idx))
    setPreviewUrls(prev => prev.filter((_, i) => i !== idx))
  }
  const removeExistingImage = async (imageId: number) => {
    if (!editing || !confirm('Supprimer cette image ?')) return
    try {
      await api.delete(`/admin/products/${editing.id}/images/${imageId}/`)
      setLocalImages(prev => prev.filter(i => i.id !== imageId))
      refresh()
    } catch (e: any) { notify('error', e?.response?.data?.detail || 'Erreur') }
  }

  // ─── Submit form ────────────────────────────────────────
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setFormError(null); setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        base_price: form.base_price || '0',
        promo_price: form.promo_price ? form.promo_price : null,
        genre: form.genre, theme: form.theme,
        is_featured: form.is_featured, is_active: form.is_active,
      }
      let productId: number
      if (editing) {
        await api.patch(`/admin/products/${editing.id}/`, payload)
        productId = editing.id
      } else {
        const { data: created } = await api.post('/admin/products/', payload)
        productId = created.id
      }
      for (const file of uploadFiles) {
        const fd = new FormData()
        fd.append('image', file); fd.append('alt_text', form.name)
        try {
          await api.post(`/admin/products/${productId}/images/`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
        } catch (imgErr: any) {
          const msg = imgErr?.response?.data?.image?.[0] || imgErr?.response?.data?.detail || 'Erreur upload image'
          setFormError(`Produit enregistre mais image refusee : ${msg}`)
          setSaving(false); refresh(); return
        }
      }
      setShowForm(false); setEditing(null); setForm(EMPTY_FORM); resetImages()
      notify('success', editing ? 'Produit modifie.' : 'Produit cree.')
      refresh()
    } catch (e: any) {
      const d = e?.response?.data
      let msg = 'Erreur'
      if (typeof d === 'string') msg = d
      else if (d?.detail) msg = d.detail
      else if (d && typeof d === 'object') msg = Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' - ')
      setFormError(msg)
    } finally { setSaving(false) }
  }

  // ─── Actions unaires ────────────────────────────────────
  const suspend = async () => {
    if (!suspendTarget || suspendReason.trim().length < 5) return
    setSuspending(true)
    try {
      await api.post(`/admin/product-moderation/${suspendTarget.id}/suspend/`, { reason: suspendReason.trim() })
      setSuspendTarget(null); setSuspendReason('')
      notify('success', 'Produit suspendu.')
      refresh()
    } catch (e: any) {
      notify('error', e?.response?.data?.detail || 'Erreur')
    } finally { setSuspending(false) }
  }

  const unsuspend = async (p: Product) => {
    if (!confirm(`Approuver a nouveau « ${p.name} » ?`)) return
    try {
      await api.post(`/admin/product-moderation/${p.id}/approve/`)
      notify('success', 'Produit reapprouve.')
      refresh()
    } catch (e: any) { notify('error', e?.response?.data?.detail || 'Erreur') }
  }

  const restore = async (p: Product) => {
    if (!confirm(`Restaurer « ${p.name} » ?`)) return
    try {
      await api.patch(`/admin/products/${p.id}/`, { is_active: true })
      notify('success', 'Produit restaure.')
      refresh()
    } catch (e: any) { notify('error', e?.response?.data?.detail || 'Erreur') }
  }

  const doDeleteSingle = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.delete(`/admin/products/${deleteTarget.id}/`, { data: { reason: deleteReason.trim() } })
      setDeleteTarget(null); setDeleteReason('')
      notify('success', 'Produit supprime.')
      refresh()
    } catch (e: any) {
      notify('error', e?.response?.data?.detail || 'Erreur')
    } finally { setDeleting(false) }
  }

  // ─── Bulk delete ─────────────────────────────────────────
  const doBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    setBulkWorking(true)
    try {
      const { data } = await api.post('/admin/products/bulk-delete/', { ids })
      const detail = data?.detail || 'Operation effectuee.'
      setShowBulkDelete(false)
      setSelectedIds(new Set())
      notify('success', detail)
      refresh()
    } catch (e: any) {
      notify('error', e?.response?.data?.detail || 'Erreur lors de la suppression')
    } finally { setBulkWorking(false) }
  }

  // ─── Garde-fou erreur API ──────────────────────────────
  // ??? Bulk suspend ????????????????????????????????????????
  const doBulkSuspend = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    if (bulkSuspendReason.trim().length < 5) {
      notify('error', 'Motif requis (minimum 5 caracteres).')
      return
    }
    setBulkSuspending(true)
    try {
      const { data } = await api.post('/admin/products/bulk-suspend/', {
        ids,
        reason: bulkSuspendReason.trim(),
      })
      const detail = data?.detail || 'Suspension effectuee.'
      setShowBulkSuspend(false)
      setBulkSuspendReason('')
      setSelectedIds(new Set())
      notify('success', detail)
      refresh()
    } catch (e: any) {
      notify('error', e?.response?.data?.detail || 'Erreur lors de la suspension')
    } finally { setBulkSuspending(false) }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} - {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  // ─── Rendu ──────────────────────────────────────────────
  return (
    <div>
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-[200] px-4 py-3 text-[13px] shadow-lg border max-w-[400px] ${
            toast.type === 'success'
              ? 'bg-green-50 border-green-300 text-green-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          {toast.message}
        </div>
      )}

      <AdminPageHeader
        kicker="Catalogue"
        title="Produits"
        subtitle="Tous les produits de la plateforme - vendeurs et plateforme"
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/moderation" className="btn btn-outline btn-sm">Moderation</Link>
            <button onClick={openCreate} className="btn btn-blue btn-sm">+ Creer un produit</button>

          </div>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap border-b border-line mb-5">
        {TABS.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-[.14em] transition-colors border-b-2 -mb-[1px] ${
              tab === t.key ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Barre de recherche + toggle filtres */}
      <div className="mb-4 flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[240px] max-w-[420px]">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher un produit..."
            className={inputCls + ' pl-9'}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowFilters(v => !v)}
          className={`btn btn-sm ${showFilters ? 'btn-gold' : 'btn-outline'}`}
        >
          Filtres
          {activeFilterCount > 0 && (
            <span className={`ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full text-[10px] font-bold px-1 ${
              showFilters ? 'bg-ink text-paper' : 'bg-accent text-ink'
            }`}>
              {activeFilterCount}
            </span>
          )}
        </button>

        {filtersActive && (
          <button
            type="button"
            onClick={resetFilters}
            className="btn btn-outline btn-sm"
          >
            Reinitialiser
          </button>
        )}
      </div>

      {/* Panneau de filtres (collapsible) */}
      {showFilters && (
        <div className="mb-4 border border-line bg-surface p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Source</label>
              <select
                value={sourceFilter}
                onChange={e => { setSourceFilter(e.target.value as any); setSellerFilter('') }}
                className={selectCls}
              >
                <option value="all">Tous</option>
                <option value="plateforme">Plateforme (admin)</option>
                <option value="vendeur">Vendeurs</option>
              </select>
            </div>

            {sourceFilter === 'vendeur' && availableSellers.length > 0 && (
              <div>
                <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Vendeur</label>
                <select value={sellerFilter} onChange={e => setSellerFilter(e.target.value)} className={selectCls}>
                  <option value="">Tous les vendeurs</option>
                  {availableSellers.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Genre</label>
              <select value={genreFilter} onChange={e => setGenreFilter(e.target.value)} className={selectCls}>
                <option value="">Tous</option>
                {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Categorie</label>
              <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className={selectCls}>
                <option value="">Toutes</option>
                {allCategories.map(c => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Disponibilite</label>
              <select value={availFilter} onChange={e => setAvailFilter(e.target.value as any)} className={selectCls}>
                <option value="all">Toutes</option>
                <option value="in_stock">En stock</option>
                <option value="out_of_stock">Rupture</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Prix min</label>
              <input type="number" step="0.01" value={priceMin} onChange={e => setPriceMin(e.target.value)} placeholder="0.00" className={inputCls} />
            </div>

            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Prix max</label>
              <input type="number" step="0.01" value={priceMax} onChange={e => setPriceMax(e.target.value)} placeholder="10000.00" className={inputCls} />
            </div>

            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Cree depuis</label>
              <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className={inputCls} />
            </div>

            <div>
              <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1.5">Cree jusqu'au</label>
              <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className={inputCls} />
            </div>
          </div>
        </div>
      )}

      {/* Chips de filtres actifs */}
      {activeChips.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2 items-center">
          <span className="text-[10px] font-bold tracking-[.18em] uppercase text-muted">Filtres actifs :</span>
          {activeChips.map(chip => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] bg-accent-soft text-accent-dark border border-accent-light"
            >
              {chip.label}
              <button
                type="button"
                onClick={chip.onClear}
                className="hover:text-red-600 font-bold leading-none"
                title="Retirer ce filtre"
              >
                x
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Stats + actions groupees */}
      <div className="mb-3 flex flex-wrap gap-3 items-center">
        <div className="text-[12px] text-muted flex flex-wrap gap-2 items-center">
          <span><strong className="text-ink">{filtered.length}</strong> produit{filtered.length !== 1 ? 's' : ''}</span>
          {someSelected && (
            <>
              <span className="text-line-dark">|</span>
              <span><strong className="text-accent-dark">{selectedIds.size}</strong> selectionne{selectedIds.size !== 1 ? 's' : ''}</span>
            </>
          )}
        </div>
        {someSelected && (
          <div className="flex flex-wrap gap-2 items-center ml-auto">
            <button
              type="button"
              onClick={() => setShowBulkSuspend(true)}
              disabled={!canBulkSuspend}
              className={`btn btn-sm ${canBulkSuspend ? 'btn-gold' : 'btn-outline cursor-not-allowed opacity-50'}`}
              title={canBulkSuspend ? 'Suspendre les produits selectionnes' : 'Aucun produit suspensible dans la selection'}
            >
              Suspendre ({selectedIds.size})
            </button>
            <button
              type="button"
              onClick={() => setShowBulkDelete(true)}
              disabled={!canBulkDelete}
              className={`btn btn-sm ${
                canBulkDelete
                  ? 'bg-red-600 text-white border-red-600 hover:bg-red-700 hover:border-red-700'
                  : 'bg-red-100 text-red-400 border-red-100 cursor-not-allowed'
              }`}
              title={canBulkDelete ? 'Supprimer les produits selectionnes' : 'Selectionnez uniquement des produits plateforme'}
            >
              Tout supprimer ({selectedIds.size})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-[11px] underline hover:text-accent-dark"
            >
              Deselectionner
            </button>
          </div>
        )}
      </div>

      {/* Tableau */}
      {isLoading ? (
        <div className="py-10 text-muted">Chargement...</div>
      ) : filtered.length === 0 ? (
        <div className="store-empty">
          <h2>Aucun produit {tab !== 'all' ? 'dans cette categorie' : ''}</h2>
          <p>{filtersActive ? 'Essayez de reinitialiser les filtres.' : 'Aucun produit pour le moment.'}</p>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto bg-surface">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="p-3 w-[36px]">
                  <input
                    type="checkbox"
                    checked={allEligibleSelected}
                    onChange={toggleSelectAll}
                    disabled={eligibleIds.length === 0}
                    className="w-4 h-4 accent-accent cursor-pointer"
                    title={allEligibleSelected ? 'Tout deselectionner' : 'Tout selectionner (produits eligibles)'}
                  />
                </th>
                <th className="text-left p-3 font-bold w-[70px]"></th>
                <th className="text-left p-3 font-bold">Nom</th>
                <th className="text-left p-3 font-bold">Proprietaire</th>
                <th className="text-left p-3 font-bold">Prix</th>
                <th className="text-left p-3 font-bold">Stock</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => {
                const img = getMainImage(p)
                const imgCount = p.images?.length || 0
                const isArchived = p.is_active === false
                const isSuspended = p.moderation_status === 'suspended' && !isArchived
                const canSuspend = !isArchived && !isSuspended
                const deletable = canDeleteProduct(p)
                const stock = getProductStock(p)
                const inStock = p.in_stock !== false && stock > 0
                const isSelected = selectedIds.has(p.id)
                return (
                  <tr key={p.id} className={`border-b border-line transition-colors ${isSelected ? 'bg-accent-soft/40' : 'hover:bg-surface-alt/60'}`}>
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(p.id)}
                        className="w-4 h-4 accent-accent cursor-pointer"
                        title={deletable ? 'Selectionner (suppression possible)' : 'Selectionner (suspension possible)'}
                      />
                    </td>
                    <td className="p-3">
                      {img ? (
                        <div className="relative w-12 h-14">
                          <img src={img} alt="" className="w-full h-full object-cover border border-line" />
                          {imgCount > 1 && (
                            <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] rounded-full bg-ink text-paper text-[9px] font-bold grid place-items-center px-1">
                              {imgCount}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="w-12 h-14 border border-dashed border-line bg-surface-alt grid place-items-center text-[10px] text-muted">-</div>
                      )}
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => setViewTarget(p)}
                        className="text-left font-medium hover:text-accent-dark transition-colors"
                      >
                        {p.name}
                      </button>
                      <div className="text-[10px] text-muted">#{p.id}</div>
                      {p.categories_detail && p.categories_detail.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {p.categories_detail.slice(0, 2).map(cat => (
                            <span key={cat.id} className="text-[9px] px-1.5 py-0.5 bg-accent-soft text-accent-dark border border-accent-light">
                              {cat.name}
                            </span>
                          ))}
                          {p.categories_detail.length > 2 && (
                            <span className="text-[9px] text-muted">+{p.categories_detail.length - 2}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        {isPlatformProduct(p) ? (
                          <span className="inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase bg-forest text-ivory">Admin</span>
                        ) : (
                          <span className="inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase bg-accent-soft text-accent-dark">Vendeur</span>
                        )}
                        <span className="text-muted truncate max-w-[140px]" title={getOwnerLabel(p)}>
                          {getOwnerLabel(p)}
                        </span>
                      </div>
                    </td>
                    <td className="p-3 font-bold">{fmtFDJ(p.effective_price || p.base_price)}</td>
                    <td className="p-3">
                      <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${inStock ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>
                        {inStock ? `${stock} en stock` : 'Rupture'}
                      </span>
                    </td>
                    <td className="p-3"><StatusPill status={pillStatus(p)} /></td>
                    <td className="p-3">
                      <div className="flex justify-end gap-1">
                        <IconButton title="Voir" onClick={() => setViewTarget(p)}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        </IconButton>
                        <IconButton title="Modifier" onClick={() => openEdit(p)}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </IconButton>
                        {canSuspend && (
                          <IconButton title="Suspendre" onClick={() => setSuspendTarget(p)} danger>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                              <circle cx="12" cy="12" r="10" />
                              <path d="M4.93 4.93l14.14 14.14" />
                            </svg>
                          </IconButton>
                        )}
                        {isSuspended && (
                          <IconButton title="Approuver" onClick={() => unsuspend(p)}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                          </IconButton>
                        )}
                        {isArchived && (
                          <IconButton title="Restaurer" onClick={() => restore(p)}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                              <path d="M3 12a9 9 0 1 0 3-6.7" />
                              <path d="M3 4v5h5" />
                            </svg>
                          </IconButton>
                        )}
                        {!isArchived && deletable && (
                          <IconButton title="Supprimer" onClick={() => setDeleteTarget(p)} danger>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                              <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            </svg>
                          </IconButton>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* FORM MODAL (inchange) */}
      <AdminModal
        open={showForm}
        onClose={() => { setShowForm(false); setEditing(null); resetImages() }}
        title={editing ? `Modifier « ${editing.name} »` : 'Nouveau produit'}
        kicker="Catalogue"
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => { setShowForm(false); setEditing(null); resetImages() }} className="btn btn-outline btn-sm" disabled={saving}>Annuler</button>
            <button type="submit" form="product-form" className="btn btn-gold btn-sm" disabled={saving}>{saving ? 'Enregistrement...' : (editing ? 'Enregistrer' : 'Creer le produit')}</button>
          </>
        }
      >
        <form id="product-form" onSubmit={submit} className="space-y-5">
          {formError && (<div className="border border-red-300 bg-red-50 text-red-700 px-4 py-3 text-[12px]">{formError}</div>)}
          <AdminFormField label="Nom" required>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required placeholder="Ex. Abaya Safiya" className={inputCls} />
          </AdminFormField>
          <AdminFormField label="Description" hint="Texte affiche sur la fiche produit">
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} placeholder="Decrivez la piece..." className={textareaCls} />
          </AdminFormField>
          <div className="grid sm:grid-cols-2 gap-4">
            <AdminFormField label="Prix de base (FDJ)" required>
              <input type="number" step="0.01" value={form.base_price} onChange={e => setForm({ ...form, base_price: e.target.value })} required placeholder="0.00" className={inputCls} />
            </AdminFormField>
            <AdminFormField label="Prix promo (FDJ)" hint="Optionnel">
              <input type="number" step="0.01" value={form.promo_price} onChange={e => setForm({ ...form, promo_price: e.target.value })} placeholder="0.00" className={inputCls} />
            </AdminFormField>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <AdminFormField label="Genre">
              <select value={form.genre} onChange={e => setForm({ ...form, genre: e.target.value })} className={selectCls}>
                {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </AdminFormField>
            <AdminFormField label="Theme">
              <select value={form.theme} onChange={e => setForm({ ...form, theme: e.target.value })} className={selectCls}>
                {THEMES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </AdminFormField>
          </div>
          <div className="pt-2 border-t border-line">
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">Images du produit</label>
            {localImages.length > 0 && (
              <div className="mb-4">
                <div className="text-[10px] text-muted mb-2">Images actuelles ({localImages.length})</div>
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                  {localImages.map(img => (
                    <div key={img.id} className="relative group">
                      <img src={img.image_url || img.image} alt="" className="w-full aspect-[3/4] object-cover border border-line bg-surface-alt" />
                      {img.is_main && (<span className="absolute top-1 left-1 bg-accent text-ink text-[7px] font-bold px-1 py-0.5 uppercase">Principal</span>)}
                      <button type="button" onClick={() => removeExistingImage(img.id)} className="absolute top-1 right-1 w-5 h-5 bg-red-600 text-white rounded-full text-[11px] leading-none opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center" title="Supprimer">x</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {previewUrls.length > 0 && (
              <div className="mb-4">
                <div className="text-[10px] text-accent-dark font-bold mb-2">Nouvelles images a uploader ({previewUrls.length})</div>
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                  {previewUrls.map((url, i) => (
                    <div key={i} className="relative group">
                      <img src={url} alt="" className="w-full aspect-[3/4] object-cover border border-accent bg-surface-alt" />
                      <button type="button" onClick={() => removeUploadFile(i)} className="absolute top-1 right-1 w-5 h-5 bg-red-600 text-white rounded-full text-[11px] leading-none opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center" title="Retirer">x</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={onFilesSelect} className="hidden" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              className={`w-full border-2 border-dashed py-4 text-center transition-colors ${isDragging ? 'border-accent bg-accent-soft' : 'border-line hover:border-accent'}`}
            >
              <div className="text-[12px] text-ink font-medium">Cliquez ou glissez des images ici</div>
              <div className="text-[10px] text-muted mt-1">JPG - PNG - WebP - max 10 Mo par image</div>
            </button>
          </div>
          <div className="flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_featured} onChange={e => setForm({ ...form, is_featured: e.target.checked })} className="accent-accent w-4 h-4" />
              <span className="text-[12px] font-medium text-ink">Mis en avant</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} className="accent-accent w-4 h-4" />
              <span className="text-[12px] font-medium text-ink">Actif</span>
            </label>
          </div>
        </form>
      </AdminModal>

      {/* SUSPEND MODAL */}
      <AdminModal
        open={!!suspendTarget}
        onClose={() => { setSuspendTarget(null); setSuspendReason('') }}
        title="Suspendre le produit"
        kicker="Moderation"
        maxWidth="max-w-lg"
        footer={
          <>
            <button type="button" onClick={() => { setSuspendTarget(null); setSuspendReason('') }} className="btn btn-outline btn-sm" disabled={suspending}>Annuler</button>
            <button type="button" onClick={suspend} disabled={suspending || suspendReason.trim().length < 5} className="btn btn-gold btn-sm">{suspending ? 'Suspension...' : 'Suspendre'}</button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[13px] text-muted leading-relaxed">
            Le produit <strong className="text-ink">{suspendTarget?.name}</strong> sera retire du catalogue public.
          </p>
          <AdminFormField label="Motif de suspension" required hint="Minimum 5 caracteres">
            <textarea value={suspendReason} onChange={e => setSuspendReason(e.target.value)} rows={4} placeholder="Ex. Non-conformite, retrait commercial..." className={textareaCls} />
          </AdminFormField>
        </div>
      </AdminModal>

      {/* DELETE SINGLE MODAL */}
      <AdminModal
        open={!!deleteTarget}
        onClose={() => { setDeleteTarget(null); setDeleteReason('') }}
        title="Supprimer le produit"
        kicker="Attention"
        maxWidth="max-w-lg"
        footer={
          <>
            <button type="button" onClick={() => { setDeleteTarget(null); setDeleteReason('') }} className="btn btn-outline btn-sm" disabled={deleting}>Annuler</button>
            <button type="button" onClick={doDeleteSingle} disabled={deleting} className="btn btn-gold btn-sm">{deleting ? 'Suppression...' : 'Supprimer'}</button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[13px] text-muted leading-relaxed">
            Le produit <strong className="text-ink">{deleteTarget?.name}</strong> sera archive. Le vendeur recevra une notification avec le motif.
          </p>
          <AdminFormField label="Motif du retrait" hint="Optionnel - visible par le vendeur">
            <textarea value={deleteReason} onChange={e => setDeleteReason(e.target.value)} rows={3} placeholder="Ex. Produit non conforme..." className={textareaCls} />
          </AdminFormField>
        </div>
      </AdminModal>

      {/* BULK DELETE MODAL */}
      <AdminModal
        open={showBulkDelete}
        onClose={() => { if (!bulkWorking) setShowBulkDelete(false) }}
        title={`Supprimer ${selectedIds.size} produit${selectedIds.size > 1 ? 's' : ''}`}
        kicker="Zone dangereuse"
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setShowBulkDelete(false)} disabled={bulkWorking} className="btn btn-outline btn-sm">Annuler</button>
            <button type="button" onClick={doBulkDelete} disabled={bulkWorking || selectedIds.size === 0} className="btn btn-gold btn-sm">{bulkWorking ? 'Suppression...' : 'Confirmer la suppression'}</button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="border border-red-300 bg-red-50 text-red-800 px-3 py-2 text-[12px] leading-relaxed">
            <strong>Attention :</strong> cette action est irreversible. Les produits sans commande seront definitivement supprimes. Ceux ayant des commandes seront archives (pour preserver l'historique).
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Produits selectionnes ({selectedIds.size}) - decochez pour retirer de la selection
            </div>
            <div className="border border-line max-h-[300px] overflow-y-auto">
              {Array.from(selectedIds).map(id => {
                const p = products.find(x => x.id === id)
                if (!p) return null
                return (
                  <label key={id} className="flex items-center gap-2 px-3 py-2 border-b border-line last:border-b-0 hover:bg-surface-alt cursor-pointer">
                    <input type="checkbox" checked onChange={() => toggleSelect(id)} className="w-4 h-4 accent-accent" />
                    <span className="text-[12px] text-ink font-medium flex-1 truncate">{p.name}</span>
                    <span className="text-[11px] text-muted">#{p.id}</span>
                  </label>
                )
              })}
            </div>
          </div>
        </div>
      </AdminModal>

      {/* BULK SUSPEND MODAL */}
      <AdminModal
        open={showBulkSuspend}
        onClose={() => { if (!bulkSuspending) { setShowBulkSuspend(false); setBulkSuspendReason('') } }}
        title={`Suspendre ${selectedIds.size} produit${selectedIds.size > 1 ? 's' : ''}`}
        kicker="Suspension en masse"
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => { setShowBulkSuspend(false); setBulkSuspendReason('') }}
              disabled={bulkSuspending}
              className="btn btn-outline btn-sm"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={doBulkSuspend}
              disabled={bulkSuspending || bulkSuspendReason.trim().length < 5}
              className="btn btn-gold btn-sm"
            >
              {bulkSuspending ? 'Suspension...' : 'Confirmer la suspension'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="border border-yellow-300 bg-yellow-50 text-yellow-800 px-3 py-2 text-[12px] leading-relaxed">
            Les produits seront retires du catalogue public. Les vendeurs concernes recevront une notification avec le motif. Vous pourrez les reapprouver via l'onglet Suspendus.
          </div>

          <AdminFormField
            label="Motif de suspension"
            required
            hint="Minimum 5 caracteres - visible par les vendeurs"
          >
            <textarea
              value={bulkSuspendReason}
              onChange={e => setBulkSuspendReason(e.target.value)}
              rows={4}
              placeholder="Ex. Non-conformite, contrefacon, produit dangereux..."
              className={textareaCls}
            />
          </AdminFormField>

          <div>
            <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Produits concernes ({selectedProducts.length}) - decochez pour retirer
            </div>
            <div className="border border-line max-h-[300px] overflow-y-auto">
              {selectedProducts.map(p => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 px-3 py-2 border-b border-line last:border-b-0 hover:bg-surface-alt cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked
                    onChange={() => toggleSelect(p.id)}
                    className="w-4 h-4 accent-accent"
                  />
                  <span className="text-[12px] text-ink font-medium flex-1 truncate">{p.name}</span>
                  <span className="text-[10px] text-muted">{getOwnerLabel(p)}</span>
                  <span className="text-[10px] text-muted">#{p.id}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </AdminModal>

      {/* VIEW MODAL */}
      <AdminModal
        open={!!viewTarget}
        onClose={() => setViewTarget(null)}
        title={viewTarget?.name || ''}
        kicker="Detail produit"
        maxWidth="max-w-2xl"
        footer={
          <>
            <button type="button" onClick={() => setViewTarget(null)} className="btn btn-outline btn-sm">Fermer</button>
            {viewTarget && (
              <button type="button" onClick={() => { openEdit(viewTarget); setViewTarget(null) }} className="btn btn-gold btn-sm">Modifier</button>
            )}
          </>
        }
      >
        {viewTarget && (
          <div className="space-y-5">
            <div className="flex gap-4">
              {getMainImage(viewTarget) ? (
                <img src={getMainImage(viewTarget)} alt="" className="w-36 h-44 object-cover border border-line bg-surface-alt shrink-0" />
              ) : (
                <div className="w-36 h-44 border border-dashed border-line bg-surface-alt grid place-items-center text-[11px] text-muted shrink-0">Pas d'image</div>
              )}
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusPill status={pillStatus(viewTarget)} />
                  {isPlatformProduct(viewTarget) ? (
                    <span className="inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase bg-forest text-ivory">Admin</span>
                  ) : (
                    <span className="inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase bg-accent-soft text-accent-dark">Vendeur</span>
                  )}
                </div>
                <div className="font-display text-[22px] font-medium leading-tight">{viewTarget.name}</div>
                <div className="text-[11px] text-muted">#{viewTarget.id} - {viewTarget.slug}</div>
                <div className="text-[13px] text-muted mt-2">
                  <span className="font-medium text-ink">Proprietaire :</span> {getOwnerLabel(viewTarget)}
                </div>
                {viewTarget.created_at && (
                  <div className="text-[13px] text-muted">
                    <span className="font-medium text-ink">Cree le :</span> {fmtDate(viewTarget.created_at)}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="border border-line p-3">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Prix base</div>
                <div className="font-bold text-ink">{fmtFDJ(viewTarget.base_price)}</div>
              </div>
              {viewTarget.promo_price && (
                <div className="border border-accent p-3 bg-accent-soft/40">
                  <div className="text-[10px] font-bold tracking-[.18em] uppercase text-accent-dark mb-1">Promo</div>
                  <div className="font-bold text-accent-dark">{fmtFDJ(viewTarget.promo_price)}</div>
                </div>
              )}
              <div className="border border-line p-3">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Stock total</div>
                <div className="font-bold text-ink">{getProductStock(viewTarget)}</div>
              </div>
              <div className="border border-line p-3">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Mis en avant</div>
                <div className="font-bold text-ink">{viewTarget.is_featured ? 'Oui' : 'Non'}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {viewTarget.genre && (
                <div>
                  <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Genre</div>
                  <span className="inline-block px-2 py-1 text-[11px] bg-ink text-paper font-bold uppercase">{viewTarget.genre}</span>
                </div>
              )}
              {viewTarget.theme && (
                <div>
                  <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-1">Theme</div>
                  <span className="text-[13px] text-ink">{viewTarget.theme}</span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-line">
              <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                Categories ({viewTarget.categories_detail?.length || 0})
              </div>
              {viewTarget.categories_detail && viewTarget.categories_detail.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {viewTarget.categories_detail.map(cat => (
                    <span key={cat.id} className="inline-flex items-center px-2.5 py-1 text-[11px] bg-accent-soft text-accent-dark border border-accent-light font-medium">
                      {cat.name}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-[12px] text-muted italic">Aucune categorie</div>
              )}
            </div>

            {viewTarget.variants && viewTarget.variants.length > 0 && (
              <div className="pt-3 border-t border-line">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
                  Variantes ({viewTarget.variants.length})
                </div>
                <div className="border border-line">
                  <table className="w-full text-[12px]">
                    <thead className="bg-surface-alt border-b border-line">
                      <tr>
                        <th className="text-left p-2 font-bold">Taille</th>
                        <th className="text-left p-2 font-bold">Couleur</th>
                        <th className="text-right p-2 font-bold">Stock</th>
                        <th className="text-left p-2 font-bold">Etat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewTarget.variants.map((v, idx) => (
                        <tr key={v.id || idx} className="border-b border-line last:border-b-0">
                          <td className="p-2">{v.size_name || '-'}</td>
                          <td className="p-2">{v.color_name || '-'}</td>
                          <td className="p-2 text-right font-bold">{v.stock ?? '-'}</td>
                          <td className="p-2">
                            <span className={`inline-block px-1.5 py-0.5 text-[10px] font-bold uppercase ${v.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>
                              {v.is_active ? 'Actif' : 'Inactif'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {viewTarget.description && (
              <div className="pt-3 border-t border-line">
                <div className="text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">Description</div>
                <p className="text-[13px] text-ink leading-relaxed whitespace-pre-wrap">{viewTarget.description}</p>
              </div>
            )}
          </div>
        )}
      </AdminModal>
    </div>
  )
}
