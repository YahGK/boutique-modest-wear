import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import api from '../../lib/api'

const schema = z.object({
  email: z.string().email('Email invalide'),
})
type FormData = z.infer<typeof schema>

export function ForgotPassword() {
  const [sent, setSent] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      const { data: res } = await api.post('/auth/password-reset/', data)
      return res
    },
    onSuccess: () => setSent(true),
  })

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="font-display text-4xl mb-2">Mot de passe oublié</h1>
      <p className="text-sm text-muted mb-8">
        Entrez votre email pour recevoir un lien de réinitialisation.
      </p>

      {sent ? (
        <div className="border border-line bg-surface p-6 space-y-3">
          <p className="text-sm text-ink">
            Si un compte existe avec cet email, vous recevrez un lien de réinitialisation sous quelques minutes.
          </p>
          <p className="text-xs text-muted">
            Vérifiez vos spams si vous ne recevez rien.
          </p>
          <Link to="/login" className="text-link">← Retour à la connexion</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-5">
          <div>
            <label className="block text-[10px] tracking-[.15em] uppercase font-semibold text-ink mb-2">
              Email
            </label>
            <input
              type="email"
              autoComplete="email"
              {...register('email')}
              className="w-full border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-accent transition-colors"
            />
            {errors.email && (
              <p className="text-xs text-red-700 mt-1">{errors.email.message}</p>
            )}
          </div>

          <button type="submit" disabled={mutation.isPending} className="btn w-full">
            {mutation.isPending ? 'Envoi...' : 'Envoyer le lien'}
          </button>

          <div className="text-center pt-2">
            <Link to="/login" className="text-xs text-muted underline">
              ← Retour à la connexion
            </Link>
          </div>
        </form>
      )}
    </div>
  )
}