import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import api from '../../lib/api'

export function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!token) {
      setStatus('error')
      setMessage('Lien invalide : token manquant.')
      return
    }
    api
      .post('/auth/verify-email/', { token })
      .then(() => {
        setStatus('ok')
        setMessage('Votre email est verifie. Vous pouvez maintenant vous connecter.')
      })
      .catch((e) => {
        setStatus('error')
        const d = e?.response?.data
        setMessage(
          d?.detail ||
            d?.token?.[0] ||
            'Lien invalide ou expire. Demandez un nouveau lien.'
        )
      })
  }, [token])

  return (
    <div className="mx-auto max-w-md px-6 py-16 text-center">
      <h1 className="font-display text-3xl mb-4">
        {status === 'loading' && 'Verification en cours...'}
        {status === 'ok' && 'Email verifie'}
        {status === 'error' && 'Verification impossible'}
      </h1>
      <p className="text-sm mb-8">{message}</p>
      {status !== 'loading' && (
        <Link
          to="/login"
          className="inline-block border-2 border-neutral-900 bg-neutral-900 text-white px-6 py-3 text-sm uppercase tracking-wider hover:bg-white hover:text-neutral-900"
        >
          Aller a la connexion
        </Link>
      )}
    </div>
  )
}