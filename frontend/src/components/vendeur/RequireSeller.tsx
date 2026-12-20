import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuthStore } from '../../stores/authStore'

interface Props {
  children: ReactNode
}

export function RequireSeller({ children }: Props) {
  const user = useAuthStore((s) => s.user)
  // @ts-ignore — ajoute un champ bootstrapped si pas déjà présent
  const bootstrapped = useAuthStore((s: any) => s.bootstrapped)
  const location = useLocation()

  // Si l'auth n'est pas encore tentée, on attend (évite le redirect prématuré)
  if (bootstrapped === false) {
    return (
      <div className="min-h-screen grid place-items-center text-sm text-[#92877c]">
        Vérification de votre session...
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (user.role !== 'vendeur') {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}