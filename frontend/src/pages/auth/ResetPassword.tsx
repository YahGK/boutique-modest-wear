import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import api from '../../lib/api'

const schema = z.object({
  new_password: z.string().min(10, 'Au moins 10 caractères'),
  new_password_confirm: z.string(),
}).refine((d) => d.new_password === d.new_password_confirm, {
  message: 'Les mots de passe ne correspondent pas',
  path: ['new_password_confirm'],
})
type FormData = z.infer<typeof schema>

export function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const uid = params.get('uid') || ''
  const token = params.get('token') || ''

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      const { data: res } = await api.post('/auth/password-reset/confirm/', {
        uid,
        token,
        new_password: data.new_password,
      })
      return res
    },
    onSuccess: () => {
      navigate('/login', { replace: true })
    },
    onError: (e: AxiosError<{ detail?: string }>) => {
      setServerError(e.response?.data?.detail || 'Lien invalide ou expiré.')
    },
  })

  if (!uid || !token) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <h1 className="font-display text-3xl mb-3">Lien invalide</h1>
        <p className="text-sm text-muted mb-6">
          Ce lien de réinitialisation est incomplet.
        </p>
        <Link to="/forgot-password" className="btn">Demander un nouveau lien</Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="font-display text-4xl mb-2">Nouveau mot de passe</h1>
      <p className="text-sm text-muted mb-8">
        Choisissez un nouveau mot de passe sécurisé.
      </p>

      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-5">
        {serverError && (
          <div className="border border-red-700 bg-red-50 p-3 text-sm text-red-800">
            {serverError}
          </div>
        )}

        <div>
          <label className="block text-[10px] tracking-[.15em] uppercase font-semibold text-ink mb-2">
            Nouveau mot de passe
          </label>
          <input
            type="password"
            autoComplete="new-password"
            {...register('new_password')}
            className="w-full border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-accent transition-colors"
          />
          {errors.new_password && (
            <p className="text-xs text-red-700 mt-1">{errors.new_password.message}</p>
          )}
        </div>

        <div>
          <label className="block text-[10px] tracking-[.15em] uppercase font-semibold text-ink mb-2">
            Confirmer
          </label>
          <input
            type="password"
            autoComplete="new-password"
            {...register('new_password_confirm')}
            className="w-full border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-accent transition-colors"
          />
          {errors.new_password_confirm && (
            <p className="text-xs text-red-700 mt-1">{errors.new_password_confirm.message}</p>
          )}
        </div>

        <button type="submit" disabled={mutation.isPending} className="btn w-full">
          {mutation.isPending ? 'Enregistrement...' : 'Enregistrer le mot de passe'}
        </button>

        <div className="text-center pt-2">
          <Link to="/login" className="text-xs text-muted underline">
            ← Retour à la connexion
          </Link>
        </div>
      </form>
    </div>
  )
}