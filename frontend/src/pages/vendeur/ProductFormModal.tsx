import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'

// ─── Types ───────────────────────────────────────────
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
  images: ProductImage[]
  variants: ProductVariant[]
}

interface ProductVariant {
  id?: number
  size_id?: number
  color_id?: number
  size_name?: string
  color_name?: string
  sku?: string
  stock: number
  price_override?: string | null
  is_active?: boolean
}

interface ProductImage {
  id: number
  image: string
  image_url: string
  alt_text: string
  is_main: boolean
  order: number
}

interface RefItem { id: number; name: string }

interface Props {
  product: Product | null
  onClose: () => void
}

// ─── Composant ───────────────────────────────────────
export function ProductFormModal({ product, onClose }: Props) {
  const isEdit = !!product
  const qc = useQueryClient()

  // Refs depuis l'API
  const { data: categories = [] } = useQuery<RefItem[]>({
    queryKey: ['ref-categories'],
    queryFn: async () => (await api.get('/products/categories/')).data,
  })
  const { data: occasions = [] } = useQuery<RefItem[]>({
    queryKey: ['ref-occasions'],
    queryFn: async () => (await api.get('/products/occasions/')).data,
  })
  const { data: sizes = [] } = useQuery<RefItem[]>({
    queryKey: ['ref-sizes'],
    queryFn: async () => (await api.get('/products/sizes/')).data,
  })
  const { data: colors = [] } = useQuery<RefItem[]>({
    queryKey: ['ref-colors'],
    queryFn: async () => (await api.get('/products/colors/')).data,
  })

  // ─── État du formulaire ───
  const [name, setName] = useState(product?.name ?? '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [shortDescription, setShortDescription] = useState(product?.short_description ?? '')
  const [genre, setGenre] = useState(product?.genre ?? 'femme')
  const [sleeve, setSleeve] = useState(product?.sleeve ?? 'na')
  const [basePrice, setBasePrice] = useState(product?.base_price ?? '')
  const [promoPrice, setPromoPrice] = useState(product?.promo_price ?? '')
  const [requiresMeasurements, setRequiresMeasurements] = useState(product?.requires_measurements ?? false)
  const [isChildSize, setIsChildSize] = useState(product?.is_child_size ?? false)
  const [childAgeMin, setChildAgeMin] = useState<string>(product?.child_age_min?.toString() ?? '')
  const [childAgeMax, setChildAgeMax] = useState<string>(product?.child_age_max?.toString() ?? '')
  const [isFeatured, setIsFeatured] = useState(product?.is_featured ?? false)
  const [selectedCategories, setSelectedCategories] = useState<number[]>([])
  const [selectedOccasions, setSelectedOccasions] = useState<number[]>([])
  const [variants, setVariants] = useState<ProductVariant[]>(product?.variants?.map(v => ({
    size_id: undefined, // sera déduit
    color_id: undefined,
    stock: v.stock,
    price_override: v.price_override ?? '',
  })) ?? [])
  const [error, setError] = useState('')

  // Note : le serializer backend attend size_id/color_id. Le GET renvoie size_name/color_name
  // Il faut mapper au chargement si en mode édition — on utilise une map après chargement des refs
  useEffect(() => {
    if (product?.variants && sizes.length > 0 && colors.length > 0) {
      const mapped = product.variants.map(v => {
        const size = sizes.find(s => s.name === v.size_name)
        const color = colors.find(c => c.name === v.color_name)
        return {
          size_id: size?.id,
          color_id: color?.id,
          stock: v.stock,
          price_override: v.price_override ?? '',
        }
      })
      setVariants(mapped)
    }
  }, [product?.id, sizes.length, colors.length])

  // ─── Mutations ───
  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        description,
        short_description: shortDescription,
        genre,
        sleeve,
        base_price: basePrice,
        promo_price: promoPrice ? promoPrice : null,
        requires_measurements: requiresMeasurements,
        is_child_size: isChildSize,
        child_age_min: childAgeMin ? Number(childAgeMin) : null,
        child_age_max: childAgeMax ? Number(childAgeMax) : null,
        is_featured: isFeatured,
        category_ids: selectedCategories,
        occasion_ids: selectedOccasions,
        variants: variants
          .filter(v => v.size_id && v.color_id)
          .map(v => ({
            size_id: v.size_id,
            color_id: v.color_id,
            stock: v.stock,
            price_override: v.price_override ? v.price_override : null,
            is_active: true,
          })),
      }
      if (isEdit && product) {
        return (await api.patch(`/seller/products/${product.id}/`, payload)).data
      }
      return (await api.post('/seller/products/', payload)).data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-products'] })
      qc.invalidateQueries({ queryKey: ['seller-dashboard'] })
      onClose()
    },
    onError: (e: any) => {
      const data = e?.response?.data
      if (data) setError(JSON.stringify(data))
      else setError('Erreur lors de la sauvegarde.')
    },
  })

  const deleteImageMutation = useMutation({
    mutationFn: async (imageId: number) => {
      await api.delete(`/seller/products/${product!.id}/images/${imageId}/`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seller-products'] }),
  })

  const uploadImageMutation = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('image', file)
      form.append('alt_text', name || product?.name || 'Image produit')
      const { data } = await api.post(`/seller/products/${product!.id}/images/`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['seller-products'] }),
  })

  // ─── Actions ───
  const toggleCategory = (id: number) => {
    setSelectedCategories(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }
  const toggleOccasion = (id: number) => {
    setSelectedOccasions(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }
  const addVariant = () => {
    setVariants([...variants, { stock: 0, price_override: '' }])
  }
  const updateVariant = (idx: number, patch: Partial<ProductVariant>) => {
    setVariants(variants.map((v, i) => i === idx ? { ...v, ...patch } : v))
  }
  const removeVariant = (idx: number) => {
    setVariants(variants.filter((_, i) => i !== idx))
  }
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && product) uploadImageMutation.mutate(file)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!name.trim()) { setError('Le nom est obligatoire'); return }
    if (!basePrice) { setError('Le prix de base est obligatoire'); return }
    saveMutation.mutate()
  }

  // ─── Render ───
  return (
    <div className="fixed inset-0 bg-black/50 z-[100] flex items-start justify-center overflow-y-auto p-4">
      <div className="bg-[#fffdfa] rounded-xl w-full max-w-3xl my-8 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#eee8e0]">
          <div>
            <h2 className="font-serif text-2xl text-[#2c2723]">
              {isEdit ? 'Modifier le produit' : 'Nouveau produit'}
            </h2>
            {isEdit && product && (
              <p className="text-xs text-[#92877c] mt-1">
                {product.moderation_status === 'pending' && 'En attente de validation admin'}
                {product.moderation_status === 'approved' && '✓ Publié'}
                {product.moderation_status === 'rejected' && `✗ Refusé : ${product.rejection_reason || 'sans motif'}`}
                {product.moderation_status === 'draft' && 'Brouillon'}
                {product.moderation_status === 'suspended' && 'Suspendu'}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-[#eee8e0] hover:bg-[#f5f0e8] text-[#756b61]"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-xs">
              {error}
            </div>
          )}

          {/* Identité */}
          <section>
            <h3 className="text-[10px] uppercase tracking-widest text-[#a38a6c] font-bold mb-3">
              Identité
            </h3>
            <div className="grid gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#433c35] mb-1.5">Nom *</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#c6a87d] outline-none"
                  placeholder="Abaya élégante brodée"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#433c35] mb-1.5">Description courte</label>
                <input
                  type="text"
                  value={shortDescription}
                  onChange={e => setShortDescription(e.target.value)}
                  className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#c6a87d] outline-none"
                  placeholder="Résumé affiché dans le catalogue"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#433c35] mb-1.5">Description complète</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  rows={3}
                  className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#c6a87d] outline-none"
                  placeholder="Description détaillée..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#433c35] mb-1.5">Genre *</label>
                  <select
                    value={genre}
                    onChange={e => setGenre(e.target.value)}
                    className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#c6a87d] outline-none"
                  >
                    <option value="femme">Femme</option>
                    <option value="homme">Homme</option>
                    <option value="enfant">Enfant</option>
                    <option value="mixte">Mixte</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#433c35] mb-1.5">Manche</label>
                  <select
                    value={sleeve}
                    onChange={e => setSleeve(e.target.value)}
                    className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#c6a87d] outline-none"
                  >
                    <option value="na">Non applicable</option>
                    <option value="courte">Courte</option>
                    <option value="longue">Longue</option>
                    <option value="3/4">3/4</option>
                    <option value="sans">Sans manches</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* Prix */}
          <section>
            <h3 className="text-[10px] uppercase tracking-widest text-[#a38a6c] font-bold mb-3">
              Prix
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#433c35] mb-1.5">Prix de base (FDJ) *</label>
                <input
                  type="text"
                  value={basePrice}
                  onChange={e => setBasePrice(e.target.value)}
                  className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#c6a87d] outline-none"
                  placeholder="89.90"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#433c35] mb-1.5">Prix promo (FDJ)</label>
                <input
                  type="text"
                  value={promoPrice}
                  onChange={e => setPromoPrice(e.target.value)}
                  className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white focus:border-[#c6a87d] outline-none"
                  placeholder=""
                />
              </div>
            </div>
          </section>

          {/* Catégorisation */}
          <section>
            <h3 className="text-[10px] uppercase tracking-widest text-[#a38a6c] font-bold mb-3">
              Catégorisation
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#433c35] mb-1.5">Catégories</label>
                <div className="flex flex-wrap gap-2">
                  {categories.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCategory(c.id)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                        selectedCategories.includes(c.id)
                          ? 'bg-[#3a2925] text-white border-[#3a2925]'
                          : 'bg-white text-[#433c35] border-[#e6ded4] hover:border-[#c6a87d]'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#433c35] mb-1.5">Occasions</label>
                <div className="flex flex-wrap gap-2">
                  {occasions.map(o => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => toggleOccasion(o.id)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                        selectedOccasions.includes(o.id)
                          ? 'bg-[#3a2925] text-white border-[#3a2925]'
                          : 'bg-white text-[#433c35] border-[#e6ded4] hover:border-[#c6a87d]'
                      }`}
                    >
                      {o.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Options */}
          <section>
            <h3 className="text-[10px] uppercase tracking-widest text-[#a38a6c] font-bold mb-3">
              Options
            </h3>
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm text-[#433c35]">
                <input
                  type="checkbox"
                  checked={requiresMeasurements}
                  onChange={e => setRequiresMeasurements(e.target.checked)}
                  className="rounded"
                />
                Confection sur mesure obligatoire
              </label>
              <label className="flex items-center gap-2 text-sm text-[#433c35]">
                <input
                  type="checkbox"
                  checked={isChildSize}
                  onChange={e => setIsChildSize(e.target.checked)}
                  className="rounded"
                />
                Produit pour enfant (filtre par âge)
              </label>
              {isChildSize && (
                <div className="grid grid-cols-2 gap-4 pl-6">
                  <div>
                    <label className="block text-xs text-[#433c35] mb-1">Âge min</label>
                    <input
                      type="number"
                      value={childAgeMin}
                      onChange={e => setChildAgeMin(e.target.value)}
                      className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#433c35] mb-1">Âge max</label>
                    <input
                      type="number"
                      value={childAgeMax}
                      onChange={e => setChildAgeMax(e.target.value)}
                      className="w-full border border-[#e6ded4] rounded-lg px-3 py-2 text-sm bg-white"
                    />
                  </div>
                </div>
              )}
              <label className="flex items-center gap-2 text-sm text-[#433c35]">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={e => setIsFeatured(e.target.checked)}
                  className="rounded"
                />
                Mettre en avant
              </label>
            </div>
          </section>

          {/* Variantes */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[10px] uppercase tracking-widest text-[#a38a6c] font-bold">
                Variantes ({variants.length})
              </h3>
              <button
                type="button"
                onClick={addVariant}
                className="text-xs bg-[#3a2925] text-white px-3 py-1.5 rounded-lg hover:bg-[#5a3f36]"
              >
                + Ajouter une variante
              </button>
            </div>
            {variants.length === 0 && (
              <p className="text-xs text-[#a69c91] text-center py-4 bg-[#fbf7f2] rounded-lg">
                Aucune variante. Ajoutez au moins une taille et une couleur.
              </p>
            )}
            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_1fr_80px_100px_36px] gap-2 items-center">
                  <select
                    value={v.size_id ?? ''}
                    onChange={e => updateVariant(idx, { size_id: Number(e.target.value) || undefined })}
                    className="border border-[#e6ded4] rounded-lg px-2 py-1.5 text-xs bg-white"
                  >
                    <option value="">Taille</option>
                    {sizes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <select
                    value={v.color_id ?? ''}
                    onChange={e => updateVariant(idx, { color_id: Number(e.target.value) || undefined })}
                    className="border border-[#e6ded4] rounded-lg px-2 py-1.5 text-xs bg-white"
                  >
                    <option value="">Couleur</option>
                    {colors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={v.stock}
                    onChange={e => updateVariant(idx, { stock: Number(e.target.value) || 0 })}
                    className="border border-[#e6ded4] rounded-lg px-2 py-1.5 text-xs bg-white"
                    placeholder="Stock"
                  />
                  <input
                    type="text"
                    value={v.price_override ?? ''}
                    onChange={e => updateVariant(idx, { price_override: e.target.value })}
                    className="border border-[#e6ded4] rounded-lg px-2 py-1.5 text-xs bg-white"
                    placeholder="Prix"
                  />
                  <button
                    type="button"
                    onClick={() => removeVariant(idx)}
                    className="w-9 h-9 border border-red-200 text-red-600 rounded-lg hover:bg-red-50"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Images (édition seulement) */}
          {isEdit && product && (
            <section>
              <h3 className="text-[10px] uppercase tracking-widest text-[#a38a6c] font-bold mb-3">
                Images ({product.images.length})
              </h3>
              <div className="grid grid-cols-4 gap-2 mb-3">
                {product.images.map(img => (
                  <div key={img.id} className="relative aspect-square bg-[#fbf7f2] border border-[#e6ded4] rounded-lg overflow-hidden">
                    <img src={img.image_url} alt={img.alt_text} className="w-full h-full object-cover" />
                    {img.is_main && (
                      <span className="absolute top-1 left-1 bg-[#c6a87d] text-white text-[9px] px-1.5 py-0.5 rounded">
                        Principale
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteImageMutation.mutate(img.id)}
                      className="absolute top-1 right-1 w-5 h-5 bg-white/90 rounded-full text-[#433c35] text-xs hover:bg-red-50 hover:text-red-600"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <label className="inline-block cursor-pointer text-xs bg-white border border-[#e6ded4] rounded-lg px-3 py-2 hover:border-[#c6a87d]">
                {uploadImageMutation.isPending ? 'Upload...' : '+ Ajouter une image'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <p className="text-[10px] text-[#a69c91] mt-2">
                Formats acceptés : JPG, PNG, WebP. Max 10 Mo. La première image devient principale.
              </p>
            </section>
          )}

          {!isEdit && (
            <div className="bg-[#f6f0e4] border border-[#e6d4b8] rounded-lg p-3 text-xs text-[#997448]">
              💡 Vous pourrez ajouter des images après la création du produit.
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-[#eee8e0]">
            <button
              type="button"
              onClick={onClose}
              className="text-sm text-[#756b61] hover:text-[#433c35]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="bg-[#3a2925] text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#5a3f36] disabled:opacity-50"
            >
              {saveMutation.isPending
                ? 'Enregistrement...'
                : isEdit
                ? 'Enregistrer les modifications'
                : 'Créer le produit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}