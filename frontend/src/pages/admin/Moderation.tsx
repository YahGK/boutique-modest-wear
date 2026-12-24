import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'
import { AdminPageHeader } from '../../components/admin/AdminPageHeader'
import { AdminModal } from '../../components/admin/AdminModal'
import { AdminFormField, textareaCls } from '../../components/admin/AdminFormField'
import { StatusPill } from '../../components/admin/StatusPill'
import { useAdminList, unwrapList } from '../../hooks/useAdminList'

interface Product {
  id: number
  name: string
  slug: string
  description?: string
  seller_name?: string
  seller?: { commercial_name?: string }
  base_price: string
  promo_price?: string | null
  moderation_status: string
  main_image?: string
  images?: Array<{ id: number; image_url?: string; image?: string; is_main?: boolean }>
}

function getMainImage(p: Product): string | undefined {
  if (p.main_image) return p.main_image
  const imgs = p.images || []
  const main = imgs.find((i) => i.is_main) || imgs[0]
  return main?.image_url || (main?.image ? main.image : undefined)
}

export function AdminModeration() {
  const qc = useQueryClient()
  const [rejectId, setRejectId] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [changesId, setChangesId] = useState<number | null>(null)
  const [changeNote, setChangeNote] = useState('')
  const [working, setWorking] = useState<number | null>(null)

  const { data, isLoading, isError, error } = useAdminList<Product>('/admin/product-moderation/', {
    moderation_status: 'pending',
  })
  const products = unwrapList<Product>(data)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-list'] })

  const approve = async (id: number) => {
    setWorking(id)
    try {
      await api.post(`/admin/product-moderation/${id}/approve/`)
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    } finally {
      setWorking(null)
    }
  }

  const reject = async () => {
    if (!rejectId || reason.trim().length < 5) return
    setWorking(rejectId)
    try {
      await api.post(`/admin/product-moderation/${rejectId}/reject/`, { reason: reason.trim() })
      setRejectId(null)
      setReason('')
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    } finally {
      setWorking(null)
    }
  }

  const requestChanges = async () => {
    if (!changesId || changeNote.trim().length < 5) return
    setWorking(changesId)
    try {
      await api.post(`/admin/product-moderation/${changesId}/request-changes/`, { note: changeNote.trim() })
      setChangesId(null)
      setChangeNote('')
      refresh()
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Erreur')
    } finally {
      setWorking(null)
    }
  }

  if (isError) {
    return (
      <div className="border border-red-300 bg-red-50 text-red-700 p-4 text-[12px]">
        Erreur API : {(error as any)?.response?.status} - {(error as any)?.response?.data?.detail || 'Endpoint introuvable ou acces refuse'}
      </div>
    )
  }

  return (
    <div>
      <AdminPageHeader
        kicker="Moderation"
        title="Produits a valider"
        subtitle="Approuvez, rejetez ou demandez des modifications aux produits en attente"
      />

      {isLoading ? (
        <div className="py-10 text-muted">Chargement...</div>
      ) : products.length === 0 ? (
        <div className="store-empty">
          <h2>Aucun produit a moderer</h2>
          <p>Tous les produits en attente ont ete traites.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {products.map((p) => {
            const img = getMainImage(p)
            const isWorking = working === p.id
            return (
              <div
                key={p.id}
                className="border border-line bg-surface p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:items-center hover:border-line-dark transition-colors"
              >
                {img ? (
                  <img
                    src={img}
                    alt=""
                    className="w-20 h-24 sm:w-24 sm:h-28 object-cover border border-line shrink-0 bg-surface-alt"
                  />
                ) : (
                  <div className="w-20 h-24 sm:w-24 sm:h-28 border border-dashed border-line grid place-items-center text-[10px] text-muted shrink-0">
                    Pas d'image
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="font-display text-[20px] sm:text-[22px] font-medium leading-tight truncate">
                      {p.name}
                    </h3>
                    <StatusPill status={p.moderation_status} />
                  </div>
                  <div className="text-[12px] text-muted">
                    {p.seller?.commercial_name || p.seller_name || 'Plateforme'}
                    <span className="mx-2 text-line-dark">|</span>
                    <span className="text-ink font-medium">{p.base_price} FDJ</span>
                    {p.promo_price && (
                      <>
                        <span className="mx-2 text-line-dark">|</span>
                        <span className="text-accent-dark font-medium">Promo {p.promo_price} FDJ</span>
                      </>
                    )}
                  </div>
                  {p.description && (
                    <p className="text-[12px] text-muted mt-2 line-clamp-2 leading-relaxed">
                      {p.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap sm:flex-nowrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => approve(p.id)}
                    disabled={isWorking}
                    className="btn btn-gold btn-sm flex-1 sm:flex-none"
                  >
                    {isWorking ? '...' : 'Approuver'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChangesId(p.id)}
                    disabled={isWorking}
                    className="btn btn-outline btn-sm flex-1 sm:flex-none"
                  >
                    Modifs
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectId(p.id)}
                    disabled={isWorking}
                    className="btn btn-outline btn-sm flex-1 sm:flex-none"
                  >
                    Rejeter
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* REJECT MODAL */}
      <AdminModal
        open={!!rejectId}
        onClose={() => { setRejectId(null); setReason('') }}
        title="Motif du rejet"
        kicker="Moderation"
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => { setRejectId(null); setReason('') }}
              className="btn btn-outline btn-sm"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={reject}
              disabled={reason.trim().length < 5}
              className="btn btn-gold btn-sm"
            >
              Rejeter le produit
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[13px] text-muted leading-relaxed">
            Le produit sera refuse et le vendeur recevra votre motif. Il pourra corriger et re-soumettre.
          </p>
          <AdminFormField label="Motif du rejet" required hint="Minimum 5 caracteres - visible par le vendeur">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              placeholder="Ex. Photos insuffisantes, description incomplete, produit non conforme..."
              className={textareaCls}
            />
          </AdminFormField>
        </div>
      </AdminModal>

      {/* REQUEST CHANGES MODAL */}
      <AdminModal
        open={!!changesId}
        onClose={() => { setChangesId(null); setChangeNote('') }}
        title="Demander des modifications"
        kicker="Moderation"
        maxWidth="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => { setChangesId(null); setChangeNote('') }}
              className="btn btn-outline btn-sm"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={requestChanges}
              disabled={changeNote.trim().length < 5}
              className="btn btn-gold btn-sm"
            >
              Demander les modifications
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[13px] text-muted leading-relaxed">
            Le produit repassera en <strong className="text-ink">En attente</strong>. Le vendeur verra votre note
            et pourra le corriger avant de le resoumettre.
          </p>
          <AdminFormField label="Note pour le vendeur" required hint="Minimum 5 caracteres">
            <textarea
              value={changeNote}
              onChange={(e) => setChangeNote(e.target.value)}
              rows={4}
              placeholder="Ex. Ajouter une photo du dos, preciser la matiere..."
              className={textareaCls}
            />
          </AdminFormField>
        </div>
      </AdminModal>
    </div>
  )
}
