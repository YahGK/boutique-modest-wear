import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

interface Category {
  id: number
  name: string
}

interface StoreData {
  id: number
  slug: string
  name: string
  description: string
  logo: string | null
  cover_image: string | null
  categories: number[]
  is_active: boolean
  created_at: string
  updated_at: string
}

export function SellerStore() {
  const qc = useQueryClient()

  const { data: store, isLoading } = useQuery<StoreData>({
    queryKey: ['seller-store'],
    queryFn: async () => (await api.get('/seller/store/')).data,
  })

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['ref-categories'],
    queryFn: async () => (await api.get('/products/categories/')).data,
  })

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selectedCats, setSelectedCats] = useState<number[]>([])

  useEffect(() => {
    if (store) {
      setName(store.name ?? '')
      setDescription(store.description ?? '')
      setSelectedCats(store.categories ?? [])
    }
  }, [store?.id])

  const saveMutation = useMutation({
    mutationFn: async () =>
      (
        await api.patch('/seller/store/', {
          name: name.trim(),
          description,
          categories: selectedCats,
        })
      ).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-store'] })
      qc.invalidateQueries({ queryKey: ['seller-store-header'] })
    },
  })

  const uploadMutation = useMutation({
    mutationFn: async ({
      file,
      field,
    }: {
      file: File
      field: 'logo' | 'cover_image'
    }) => {
      const form = new FormData()
      form.append(field, file)
      return (
        await api.patch('/seller/store/', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['seller-store'] })
      qc.invalidateQueries({ queryKey: ['seller-store-header'] })
    },
  })

  const toggleCat = (id: number) =>
    setSelectedCats((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )

  if (isLoading) {
    return <div className="text-sm text-[#6B7F73] py-10 text-center">Chargement...</div>
  }
  if (!store) return null

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) uploadMutation.mutate({ file: f, field: 'logo' })
  }
  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) uploadMutation.mutate({ file: f, field: 'cover_image' })
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl text-[#1B2B22]">Ma boutique</h1>
          <p className="text-sm text-[#6B7F73] mt-1">
            Personnalisez l'apparence de votre boutique publique.
          </p>
        </div>
        <Link
          to={`/boutiques/${store.slug}`}
          target="_blank"
          rel="noreferrer"
          className="bg-white border border-[#DCE8E0] hover:border-[#3B8263] text-sm text-[#1F4D3A] font-semibold px-4 py-2 rounded-xl whitespace-nowrap"
        >
          Voir la boutique ↗
        </Link>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#3C5547] mb-2">
          Image de couverture
        </label>
        <div className="relative h-48 rounded-3xl overflow-hidden bg-[#EAF2ED] border-2 border-dashed border-[#D0E1D7]">
          {store.cover_image ? (
            <img
              src={store.cover_image}
              alt="cover"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full grid place-items-center text-[#6B7F73] text-sm">
              Aucune image de couverture
            </div>
          )}
          <label className="absolute bottom-3 right-3 cursor-pointer bg-white/95 hover:bg-white border border-[#DCE8E0] text-xs font-semibold px-3 py-1.5 rounded-lg">
            {uploadMutation.isPending ? 'Upload...' : 'Changer'}
            <input
              type="file"
              accept="image/*"
              onChange={handleCoverUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="w-20 h-20 rounded-2xl bg-[#EAF2ED] border-2 border-dashed border-[#D0E1D7] overflow-hidden grid place-items-center shrink-0">
          {store.logo ? (
            <img src={store.logo} alt="logo" className="w-full h-full object-cover" />
          ) : (
            <span className="text-[#6B7F73] text-xs text-center px-1">Logo</span>
          )}
        </div>
        <div>
          <label className="inline-block cursor-pointer bg-white border border-[#DCE8E0] hover:border-[#3B8263] text-xs font-semibold px-3 py-1.5 rounded-lg">
            Choisir un logo
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </label>
          <p className="text-[10px] text-[#6B7F73] mt-1">
            Format carré recommandé (200×200)
          </p>
        </div>
      </div>

      <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-3xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[#3C5547] mb-1.5">
            Nom de la boutique
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-white border border-[#DCE8E0] rounded-xl px-3 py-2.5 text-sm focus:border-[#3B8263] outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#3C5547] mb-1.5">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="w-full bg-white border border-[#DCE8E0] rounded-xl px-3 py-2.5 text-sm focus:border-[#3B8263] outline-none"
            placeholder="Présentez votre boutique, votre style, vos engagements..."
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#3C5547] mb-2">
            Catégories proposées
          </label>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCat(c.id)}
                className={`text-xs px-3 py-1.5 rounded-full border transition ${
                  selectedCats.includes(c.id)
                    ? 'bg-[#1F4D3A] text-white border-[#1F4D3A] font-semibold'
                    : 'bg-white text-[#3C5547] border-[#DCE8E0] hover:border-[#3B8263]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="bg-[#1F4D3A] text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#163829] disabled:opacity-50"
        >
          {saveMutation.isPending ? 'Enregistrement...' : 'Enregistrer les modifications'}
        </button>
      </div>

      {saveMutation.isSuccess && (
        <div className="bg-[#EAF2ED] border border-[#D0E1D7] rounded-xl p-3 text-sm text-[#1F4D3A]">
          ✓ Boutique mise à jour.
        </div>
      )}
    </div>
  )
}