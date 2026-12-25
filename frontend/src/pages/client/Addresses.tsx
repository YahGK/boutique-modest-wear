import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import api from '../../lib/api'

interface Address {
  id: number
  label?: string
  full_name: string
  phone?: string
  line1: string
  line2?: string
  city: string
  postal_code: string
  country: string
  is_default?: boolean
}

const EMPTY: Omit<Address, 'id'> = {
  full_name: '', phone: '', line1: '', line2: '', city: '', postal_code: '', country: 'France', is_default: false,
}

export function ClientAddresses() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Partial<Address> | null>(null)

  const { data: addresses = [], isLoading } = useQuery<Address[]>({
    queryKey: ['account-addresses'],
    queryFn: async () => {
      const r = await api.get('/account/addresses/')
      return Array.isArray(r.data) ? r.data : r.data?.results ?? []
    },
  })

  const save = useMutation({
    mutationFn: async (a: Partial<Address>) => {
      if (a.id) return (await api.patch(`/account/addresses/${a.id}/`, a)).data
      return (await api.post('/account/addresses/', a)).data
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['account-addresses'] }); setEditing(null) },
  })

  const remove = useMutation({
    mutationFn: async (id: number) => { await api.delete(`/account/addresses/${id}/`) },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['account-addresses'] }),
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="font-serif text-2xl text-[#1B2B22]">Mes adresses</h1>
          <p className="text-sm text-[#6B7F73] mt-1">Carnet d'adresses de livraison.</p>
        </div>
        <button
          onClick={() => setEditing({ ...EMPTY })}
          className="bg-[#1F4D3A] text-white px-4 py-2 rounded-xl text-xs font-semibold"
        >
          + Nouvelle adresse
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-[#6B7F73]">Chargement...</p>
      ) : addresses.length === 0 ? (
        <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-8 text-center text-sm text-[#6B7F73]">
          Aucune adresse enregistrée.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {addresses.map((a) => (
            <div key={a.id} className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-4">
              <div className="flex justify-between items-start gap-2 mb-2">
                <strong className="text-sm text-[#1B2B22]">{a.label && (<span className="inline-block mr-2 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[.12em] bg-ink text-paper">{a.label}</span>)}{a.full_name}</strong>
                {a.is_default && (
                  <span className="text-[9px] uppercase bg-[#EAF2ED] text-[#1F4D3A] px-2 py-0.5 rounded-full font-bold">
                    Par défaut
                  </span>
                )}
              </div>
              <div className="text-xs text-[#3C5547] leading-relaxed">
                {a.line1}{a.line2 && <><br />{a.line2}</>}<br />
                {a.postal_code} {a.city}<br />
                {a.country}
                {a.phone && <><br />Tel: {a.phone}</>}
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => setEditing(a)} className="text-xs text-[#1F4D3A] hover:underline">
                  Modifier
                </button>
                <button
                  onClick={() => { if (confirm('Supprimer cette adresse ?')) remove.mutate(a.id) }}
                  className="text-xs text-red-600 hover:underline"
                >
                  Supprimer
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 bg-black/50 z-50 grid place-items-center p-4" onClick={() => setEditing(null)}>
          <div
            className="bg-[#FAFDFB] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-[#E3EFE8] flex justify-between items-center">
              <h2 className="font-serif text-lg text-[#1B2B22]">
                {editing.id ? 'Modifier' : 'Nouvelle adresse'}
              </h2>
              <button onClick={() => setEditing(null)} className="text-2xl text-[#6B7F73]">×</button>
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); save.mutate(editing) }}
              className="p-5 space-y-3"
            >
              <div className="grid sm:grid-cols-2 gap-3">
                                <Fld label="Étiquette (ex. Maison, Travail)" v={editing.label ?? ''} on={(v) => setEditing({ ...editing, label: v })} span />
<Fld label="Nom complet *" v={editing.full_name ?? ''} on={(v) => setEditing({ ...editing, full_name: v })} />
                <Fld label="Téléphone" v={editing.phone ?? ''} on={(v) => setEditing({ ...editing, phone: v })} />
                <Fld label="Adresse *" v={editing.line1 ?? ''} on={(v) => setEditing({ ...editing, line1: v })} span />
                <Fld label="Complément" v={editing.line2 ?? ''} on={(v) => setEditing({ ...editing, line2: v })} span />
                <Fld label="Ville *" v={editing.city ?? ''} on={(v) => setEditing({ ...editing, city: v })} />
                <Fld label="Code postal" v={editing.postal_code ?? ''} on={(v) => setEditing({ ...editing, postal_code: v })} />
                <Fld label="Pays *" v={editing.country ?? ''} on={(v) => setEditing({ ...editing, country: v })} span />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={editing.is_default ?? false}
                  onChange={(e) => setEditing({ ...editing, is_default: e.target.checked })}
                />
                Adresse par défaut
              </label>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-xs border border-[#DCE8E0] rounded-lg">
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!editing.full_name || !editing.line1 || !editing.city || save.isPending}
                  className="bg-[#1F4D3A] text-white px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {save.isPending ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function Fld({ label, v, on, span }: { label: string; v: string; on: (v: string) => void; span?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 text-xs text-[#3C5547] ${span ? 'sm:col-span-2' : ''}`}>
      {label}
      <input
        value={v}
        onChange={(e) => on(e.target.value)}
        className="border border-[#DCE8E0] rounded-lg px-3 py-2 bg-white text-[#1B2B22] text-xs focus:outline-none focus:border-[#3B8263]"
      />
    </label>
  )
}