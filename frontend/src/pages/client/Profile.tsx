import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

interface Profile {
  first_name?: string
  last_name?: string
  phone?: string
  date_of_birth?: string | null
}

export function ClientProfile() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const [form, setForm] = useState<Profile>({})

  const { data: profile, isLoading } = useQuery<Profile>({
    queryKey: ['account-profile'],
    queryFn: async () => (await api.get('/account/profile/')).data,
  })

  useEffect(() => {
    if (profile) setForm(profile)
  }, [profile])

  const save = useMutation({
    mutationFn: async (p: Profile) => (await api.patch('/account/profile/', p)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['account-profile'] }),
  })

  if (isLoading) return <p className="text-sm text-[#6B7F73]">Chargement...</p>

  return (
    <div>
      <h1 className="font-serif text-2xl text-[#1B2B22] mb-1">Mon profil</h1>
      <p className="text-sm text-[#6B7F73] mb-6">Vos informations personnelles.</p>

      <form
        onSubmit={(e) => { e.preventDefault(); save.mutate(form) }}
        className="bg-[#FAFDFB] border border-[#E3EFE8] rounded-2xl p-6 max-w-2xl space-y-4"
      >
        <div className="text-xs text-[#6B7F73]">
          Email : <strong className="text-[#1B2B22]">{user?.email}</strong>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Prénom" value={form.first_name ?? ''} onChange={(v) => setForm({ ...form, first_name: v })} />
          <Field label="Nom" value={form.last_name ?? ''} onChange={(v) => setForm({ ...form, last_name: v })} />
          <Field label="Téléphone" value={form.phone ?? ''} onChange={(v) => setForm({ ...form, phone: v })} />
          <Field label="Date de naissance" type="date" value={form.date_of_birth ?? ''} onChange={(v) => setForm({ ...form, date_of_birth: v })} />
        </div>

        {save.isSuccess && (
          <div className="bg-[#DCFCE7] text-[#166534] text-xs p-2 rounded">Profil enregistré</div>
        )}
        {save.isError && (
          <div className="bg-[#FEE2E2] text-[#991B1B] text-xs p-2 rounded">Erreur lors de l'enregistrement</div>
        )}

        <button
          type="submit"
          disabled={save.isPending}
          className="bg-[#1F4D3A] text-white px-5 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
        >
          {save.isPending ? 'Enregistrement...' : 'Enregistrer'}
        </button>
      </form>
    </div>
  )
}

function Field({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-[#3C5547]">
      {label}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="border border-[#DCE8E0] rounded-lg px-3 py-2 bg-white text-[#1B2B22] text-xs focus:outline-none focus:border-[#3B8263]"
      />
    </label>
  )
}