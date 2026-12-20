import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import api from '../../lib/api'

interface Measurement {
  id: number
  profile_name: string
  is_default?: boolean
  height_cm?: number | null
  chest_cm?: number | null
  waist_cm?: number | null
  hips_cm?: number | null
  shoulder_width_cm?: number | null
  sleeve_length_cm?: number | null
  is_child?: boolean
  child_age?: number | null
  child_height_cm?: number | null
}

const EMPTY: Partial<Measurement> = { profile_name: '', is_child: false }

export function ClientMeasurements() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Partial<Measurement> | null>(null)

  const { data: list = [], isLoading } = useQuery<Measurement[]>({
    queryKey: ['account-measurements'],
    queryFn: async () => {
      const r = await api.get('/account/measurements/')
      return Array.isArray(r.data) ? r.data : r.data?.results ?? []
    },
  })

  const save = useMutation({
    mutationFn: async (m: Partial<Measurement>) => {
      if (m.id) return (await api.patch(`/account/measurements/${m.id}/`, m)).data
      return (await api.post('/account/measurements/', m)).data
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['account-measurements'] }); setEditing(null) },
  })

  const remove = useMutation({
    mutationFn: async (id: number) => { await api.delete(`/account/measurements/${id}/`) },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['account-measurements'] }),
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="font-serif text-2xl text-[#1B2B22]">Mesures</h1>
          <p className="text-sm text-[#6B7F73] mt-1">Profils de mesures pour commandes sur mesure.</p>
        </div>
        <button
          onClick={() => setEditing({ ...EMPTY })}
          className="bg-[#1F4D3A] text-white px-4 py-2 rounded-xl text-xs font-semibold"
        >
          + Nouveau profil
        </button>
      </div>

      {isLoading ? (
        <p className="text-sm text-[#6B7F73]">Chargement...</p>
      ) : list.length === 0 ? (
        <div className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-8 text-center text-sm text-[#6B7F73]">
          Aucun profil de mesures.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {list.map((m) => (
            <div key={m.id} className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-4">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <strong className="text-sm text-[#1B2B22]">{m.profile_name}</strong>
                  {m.is_default && (
                    <span className="ml-2 text-[9px] uppercase bg-[#EAF2ED] text-[#1F4D3A] px-2 py-0.5 rounded-full font-bold">
                      Défaut
                    </span>
                  )}
                </div>
                {m.is_child && <span className="text-[9px] bg-[#FEF3C7] text-[#854D0E] px-2 py-0.5 rounded-full font-bold">ENFANT</span>}
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-[#3C5547]">
                {m.height_cm && <M label="Hauteur" v={`${m.height_cm} cm`} />}
                {m.chest_cm && <M label="Poitrine" v={`${m.chest_cm} cm`} />}
                {m.waist_cm && <M label="Taille" v={`${m.waist_cm} cm`} />}
                {m.hips_cm && <M label="Hanches" v={`${m.hips_cm} cm`} />}
                {m.shoulder_width_cm && <M label="Épaules" v={`${m.shoulder_width_cm} cm`} />}
                {m.sleeve_length_cm && <M label="Manche" v={`${m.sleeve_length_cm} cm`} />}
                {m.child_age && <M label="Âge enfant" v={`${m.child_age} ans`} />}
                {m.child_height_cm && <M label="Taille enfant" v={`${m.child_height_cm} cm`} />}
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => setEditing(m)} className="text-xs text-[#1F4D3A] hover:underline">
                  Modifier
                </button>
                <button
                  onClick={() => { if (confirm('Supprimer ce profil ?')) remove.mutate(m.id) }}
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
                {editing.id ? 'Modifier le profil' : 'Nouveau profil'}
              </h2>
              <button onClick={() => setEditing(null)} className="text-2xl text-[#6B7F73]">×</button>
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); save.mutate(editing) }}
              className="p-5 space-y-3"
            >
              <N label="Nom du profil *" v={editing.profile_name ?? ''} on={(v) => setEditing({ ...editing, profile_name: v })} />

              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={editing.is_child ?? false}
                  onChange={(e) => setEditing({ ...editing, is_child: e.target.checked })}
                />
                Mesures pour enfant
              </label>

              {editing.is_child ? (
                <div className="grid sm:grid-cols-2 gap-3">
                  <N label="Âge (ans)" type="number" v={editing.child_age ?? ''} on={(v) => setEditing({ ...editing, child_age: v ? Number(v) : null })} />
                  <N label="Taille (cm)" type="number" v={editing.child_height_cm ?? ''} on={(v) => setEditing({ ...editing, child_height_cm: v ? Number(v) : null })} />
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3">
                  <N label="Hauteur totale (cm)" type="number" v={editing.height_cm ?? ''} on={(v) => setEditing({ ...editing, height_cm: v ? Number(v) : null })} />
                  <N label="Tour de poitrine (cm)" type="number" v={editing.chest_cm ?? ''} on={(v) => setEditing({ ...editing, chest_cm: v ? Number(v) : null })} />
                  <N label="Tour de taille (cm)" type="number" v={editing.waist_cm ?? ''} on={(v) => setEditing({ ...editing, waist_cm: v ? Number(v) : null })} />
                  <N label="Tour de hanches (cm)" type="number" v={editing.hips_cm ?? ''} on={(v) => setEditing({ ...editing, hips_cm: v ? Number(v) : null })} />
                  <N label="Largeur épaules (cm)" type="number" v={editing.shoulder_width_cm ?? ''} on={(v) => setEditing({ ...editing, shoulder_width_cm: v ? Number(v) : null })} />
                  <N label="Longueur manche (cm)" type="number" v={editing.sleeve_length_cm ?? ''} on={(v) => setEditing({ ...editing, sleeve_length_cm: v ? Number(v) : null })} />
                </div>
              )}

              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={editing.is_default ?? false}
                  onChange={(e) => setEditing({ ...editing, is_default: e.target.checked })}
                />
                Profil par défaut
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-xs border border-[#DCE8E0] rounded-lg">
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!editing.profile_name || save.isPending}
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

function M({ label, v }: { label: string; v: string }) {
  return (
    <div>
      <span className="text-[#6B7F73]">{label} : </span>
      <strong>{v}</strong>
    </div>
  )
}

function N({ label, v, on, type = 'text' }: { label: string; v: string | number; on: (v: string) => void; type?: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-[#3C5547]">
      {label}
      <input
        type={type}
        value={v ?? ''}
        onChange={(e) => on(e.target.value)}
        className="border border-[#DCE8E0] rounded-lg px-3 py-2 bg-white text-[#1B2B22] text-xs focus:outline-none focus:border-[#3B8263]"
      />
    </label>
  )
}