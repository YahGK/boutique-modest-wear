import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, inputCls, selectCls, textareaCls } from '../../components/admin/AdminFormField'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface ProductImage {
  id: number
  image: string
  image_url?: string
  alt_text?: string
  is_main: boolean
  order?: number
}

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
  is_active?: boolean
  is_featured?: boolean
  genre?: string
  theme?: string
  description?: string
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

const EMPTY_FORM: ProductForm = {
  name: '',
  description: '',
  base_price: '',
  promo_price: '',
  genre: 'femme',
  theme: 'femme',
  is_featured: false,
  is_active: true,
}

const GENRES = ['femme', 'homme', 'enfant', 'mixte']
const THEMES = ['femme', 'homme', 'enfant', 'accessoire', 'cosmetique_naturel', 'cosmetique_industriel']

const STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  pending: 'En attente',
  in_review: 'En révision',
  approved: 'Approuvé',
  rejected: 'Rejeté',
  suspended: 'Suspendu',
  archived: 'Archivé',
}

function getMainImage(p: Product): string | undefined {
  if (p.main_image) return p.main_image
  const imgs = p.images || []
  const main = imgs.find((i) => i.is_main) || imgs[0]
  return main?.image_url || (main?.image ? main.image : undefined)
}

export function AdminProducts() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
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

  const { data, isLoading, isError, error } = useAdminList<Product>('/admin/products/', search ? { search } : undefined)
  const products = unwrapList<Product>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const resetImages = () => {
    previewUrls.forEach((u) => URL.revokeObjectURL(u))
    setLocalImages([])
    setUploadFiles([])
    setPreviewUrls([])
  }

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    resetImages()
    setFormError(null)
    setShowForm(true)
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
    resetImages()
    setFormError(null)
    setShowForm(true)

    // Récupérer les images via detail si pas dans la liste
    if (!p.images || p.images.length === 0) {
      try {
        const { data: detail } = await api.get(`/admin/products/${p.id}/`)
        if (detail.images) setLocalImages(detail.images)
      } catch { /* silencieux */ }
    } else {
      setLocalImages(p.images)
    }
  }

  const addFiles = (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'))
    if (images.length === 0) return
    setUploadFiles((prev) => [...prev, ...images])
    const urls = images.map((f) => URL.createObjectURL(f))
    setPreviewUrls((prev) => [...prev, ...urls])
  }

  const onFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(e.target.files || []))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    addFiles(Array.from(e.dataTransfer.files))
  }

  const removeUploadFile = (idx: number) => {
    URL.revokeObjectURL(previewUrls[idx])
    setUploadFiles((prev) => prev.filter((_, i) => i !== idx))
    setPreviewUrls((prev) => prev.filter((_, i) => i !== idx))
  }

  const removeExistingImage = async (imageId: number) => {
    if (!editing || !confirm('Supprimer cette image ?')) return
    try {
      await api.delete(`/admin/products/${editing.id}/images/${imageId}/`)
      setLocalImages((prev) => prev.filter((i) => i.id !== imageId))
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Impossible de supprimer cette image')
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        base_price: form.base_price || '0',
        promo_price: form.promo_price ? form.promo_price : null,
        genre: form.genre,
        theme: form.theme,
        is_featured: form.is_featured,
        is_active: form.is_active,
      }

      let productId: number
      if (editing) {
        await api.patch(`/admin/products/${editing.id}/`, payload)
        productId = editing.id
      } else {
        const { data: created } = await api.post('/admin/products/', payload)
        productId = created.id
      }

      // Upload des nouvelles images
      for (const file of uploadFiles) {
        const fd = new FormData()
        fd.append('image', file)
        fd.append('alt_text', form.name)
        try {
          await api.post(`/admin/products/${productId}/images/`, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          })
        } catch (imgErr: any) {
          const msg = imgErr?.response?.data?.image?.[0] || imgErr?.response?.data?.detail || 'Erreur upload image'
          setFormError(`Produit enregistré mais image refusée : ${msg}`)
          setSaving(false)
          refresh()
          return
        }
      }

      setShowForm(false)
      setEditing(null)
      setForm(EMPTY_FORM)
      resetImages()
      refresh()
    } catch (e: any) {
      const d = e?.response?.data
      let msg = 'Erreur'
      if (typeof d === 'string') msg = d
      else if (d?.detail) msg = d.detail
      else if (d && typeof d === 'object') {
        msg = Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' • ')
      }
      setFormError(msg)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (p: Product) => {
    if (!confirm(`Supprimer définitivement « ${p.name} » ?\n\nCette action est irréversible.`)) return
    try {
      await api.delete(`/admin/products/${p.id}/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Impossible de supprimer ce produit')
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} — {(error as any)?.response?.data?.detail || 'Endpoint introuvable'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader
        kicker="Catalogue"
        title="Produits"
        subtitle="Tous les produits de la plateforme — vendeurs et plateforme"
        action={
          <div className="flex gap-2">
            <Link to="/admin/moderation" className="btn btn-outline btn-sm">Modération</Link>
            <button onClick={openCreate} className="btn btn-gold btn-sm">+ Nouveau produit</button>
          </div>
        }
      />

      <div className="mb-4 max-w-[320px]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un produit…"
          className={inputCls}
        />
      </div>

      {isLoading ? (
        <div className="py-10 text-muted">Chargement…</div>
      ) : products.length === 0 ? (
        <div className="store-empty">
          <h2>Aucun produit</h2>
          <p>Ajoutez votre premier produit ou utilisez le seed catalogue.</p>
          <button onClick={openCreate} className="btn btn-gold btn-sm mt-4">+ Créer un produit</button>
        </div>
      ) : (
        <div className="border border-line overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-alt border-b border-line">
              <tr>
                <th className="text-left p-3 font-bold w-[70px]"></th>
                <th className="text-left p-3 font-bold">Nom</th>
                <th className="text-left p-3 font-bold">Vendeur</th>
                <th className="text-left p-3 font-bold">Prix</th>
                <th className="text-left p-3 font-bold">Statut</th>
                <th className="text-right p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const img = getMainImage(p)
                const imgCount = p.images?.length || 0
                return (
                  <tr key={p.id} className="border-b border-line hover:bg-surface-alt transition-colors">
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
                        <div className="w-12 h-14 border border-dashed border-line bg-surface-alt grid place-items-center text-[10px] text-muted">—</div>
                      )}
                    </td>
                    <td className="p-3 font-medium">{p.name}</td>
                    <td className="p-3 text-muted">{p.seller?.commercial_name || p.seller_name || 'Plateforme'}</td>
                    <td className="p-3 font-bold">{p.effective_price || p.base_price} FDJ</td>
                    <td className="p-3">
                      <span className={`inline-block px-2 py-1 text-[10px] font-bold uppercase ${
                        p.moderation_status === 'approved' ? 'bg-accent-soft text-accent-dark' :
                        p.moderation_status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        p.moderation_status === 'rejected' ? 'bg-red-100 text-red-700' :
                        'bg-surface-alt text-muted'
                      }`}>
                        {STATUS_LABELS[p.moderation_status] || p.moderation_status}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-1">
                      <button onClick={() => openEdit(p)} className="btn-icon" title="Modifier">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                      <button onClick={() => remove(p)} className="btn-icon btn-icon-danger" title="Supprimer">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal
        open={showForm}
        onClose={() => { setShowForm(false); setEditing(null); resetImages() }}
        title={editing ? `Modifier « ${editing.name} »` : 'Nouveau produit'}
        kicker="Catalogue"
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => { setShowForm(false); setEditing(null); resetImages() }}
              className="btn btn-outline btn-sm"
              disabled={saving}
            >
              Annuler
            </button>
            <button
              type="submit"
              form="product-form"
              className="btn btn-gold btn-sm"
              disabled={saving}
            >
              {saving ? 'Enregistrement…' : (editing ? 'Enregistrer' : 'Créer le produit')}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={submit} className="space-y-5">
          {formError && (
            <div className="border border-red-300 bg-red-50 text-red-700 px-4 py-3 text-[12px]">
              {formError}
            </div>
          )}

          <AdminFormField label="Nom" required>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              required placeholder="Ex. Abaya Safiya" className={inputCls} />
          </AdminFormField>

          <AdminFormField label="Description" hint="Texte affiché sur la fiche produit">
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3} placeholder="Décrivez la pièce…" className={textareaCls} />
          </AdminFormField>

          <div className="grid sm:grid-cols-2 gap-4">
            <AdminFormField label="Prix de base (FDJ)" required>
              <input type="number" step="0.01" value={form.base_price}
                onChange={(e) => setForm({ ...form, base_price: e.target.value })}
                required placeholder="0.00" className={inputCls} />
            </AdminFormField>
            <AdminFormField label="Prix promo (FDJ)" hint="Optionnel — laisser vide pour désactiver">
              <input type="number" step="0.01" value={form.promo_price}
                onChange={(e) => setForm({ ...form, promo_price: e.target.value })}
                placeholder="0.00" className={inputCls} />
            </AdminFormField>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <AdminFormField label="Genre">
              <select value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} className={selectCls}>
                {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </AdminFormField>
            <AdminFormField label="Thème">
              <select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })} className={selectCls}>
                {THEMES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </AdminFormField>
          </div>

          {/* ═══ IMAGES ═══ */}
          <div className="pt-2 border-t border-line">
            <label className="block text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
              Images du produit
            </label>

            {localImages.length > 0 && (
              <div className="mb-4">
                <div className="text-[10px] text-muted mb-2">Images actuelles ({localImages.length})</div>
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                  {localImages.map((img) => (
                    <div key={img.id} className="relative group">
                      <img src={img.image_url || img.image} alt="" className="w-full aspect-[3/4] object-cover border border-line bg-surface-alt" />
                      {img.is_main && (
                        <span className="absolute top-1 left-1 bg-accent text-ink text-[7px] font-bold px-1 py-0.5 uppercase">
                          Principal
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeExistingImage(img.id)}
                        className="absolute top-1 right-1 w-5 h-5 bg-red-600 text-white rounded-full text-[11px] leading-none opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center"
                        title="Supprimer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewUrls.length > 0 && (
              <div className="mb-4">
                <div className="text-[10px] text-accent-dark font-bold mb-2">
                  Nouvelles images à uploader ({previewUrls.length})
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                  {previewUrls.map((url, i) => (
                    <div key={i} className="relative group">
                      <img src={url} alt="" className="w-full aspect-[3/4] object-cover border border-accent bg-surface-alt" />
                      <button
                        type="button"
                        onClick={() => removeUploadFile(i)}
                        className="absolute top-1 right-1 w-5 h-5 bg-red-600 text-white rounded-full text-[11px] leading-none opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center"
                        title="Retirer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={onFilesSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              className={`w-full border-2 border-dashed py-4 text-center transition-colors ${
                isDragging ? 'border-accent bg-accent-soft' : 'border-line hover:border-accent'
              }`}
            >
              <div className="text-[12px] text-ink font-medium">Cliquez ou glissez des images ici</div>
              <div className="text-[10px] text-muted mt-1">JPG · PNG · WebP — max 10 Mo par image</div>
            </button>
            <p className="text-[10px] text-muted mt-2">
              La première image uploadée sera définie comme image principale.
            </p>
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_featured}
                onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                className="accent-accent w-4 h-4" />
              <span className="text-[12px] font-medium text-ink">Mis en avant</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="accent-accent w-4 h-4" />
              <span className="text-[12px] font-medium text-ink">Actif</span>
            </label>
          </div>
        </form>
      </AdminModal>
    </div>
  )
}