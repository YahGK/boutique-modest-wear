import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { useAuthStore } from '../../stores/authStore'

export function SellerSettings() {
  const user = useAuthStore((s) => s.user)

  // --- Password change ---
  const [oldPwd, setOldPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [pwdError, setPwdError] = useState('')
  const [pwdSuccess, setPwdSuccess] = useState('')

  const pwdMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post('/auth/password-change/', {
          old_password: oldPwd,
          new_password: newPwd,
          new_password_confirm: confirmPwd,
        })
      ).data,
    onSuccess: () => {
      setOldPwd('')
      setNewPwd('')
      setConfirmPwd('')
      setPwdError('')
      setPwdSuccess('Mot de passe modifié avec succès.')
      setTimeout(() => setPwdSuccess(''), 4000)
    },
    onError: (e: any) => {
      const d = e?.response?.data
      if (d) {
        const first = Object.values(d)[0]
        setPwdError(Array.isArray(first) ? String(first[0]) : String(first))
      } else {
        setPwdError('Erreur lors du changement.')
      }
    },
  })

  const submitPwd = (e: React.FormEvent) => {
    e.preventDefault()
    setPwdError('')
    setPwdSuccess('')
    if (!oldPwd || !newPwd || !confirmPwd) {
      setPwdError('Tous les champs sont requis.')
      return
    }
    if (newPwd.length < 10) {
      setPwdError('Le nouveau mot de passe doit faire au moins 10 caractères.')
      return
    }
    if (newPwd !== confirmPwd) {
      setPwdError('Les deux mots de passe ne correspondent pas.')
      return
    }
    pwdMutation.mutate()
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-serif text-4xl text-[#1F2420] tracking-[-0.02em]">Paramètres</h1>
        <p className="text-sm text-[#6B7F73] mt-1">
          Gérez votre compte et votre sécurité.
        </p>
      </div>

      {/* Compte */}
      <section className="bg-white border border-[#1A3D2E]/[0.08] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(26,61,46,0.04)]">
        <div className="px-6 py-4 border-b border-[#1A3D2E]/[0.06]">
          <h2 className="font-serif text-lg text-[#1F2420]">Informations du compte</h2>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] tracking-[0.15em] uppercase text-[#6B7F73] font-semibold mb-1.5">
                Email
              </label>
              <div className="bg-[#FAF9F5] border border-[#1A3D2E]/[0.06] rounded-lg px-3 py-2.5 text-[13px] text-[#1F2420]">
                {user?.email ?? '—'}
              </div>
            </div>
            <div>
              <label className="block text-[10px] tracking-[0.15em] uppercase text-[#6B7F73] font-semibold mb-1.5">
                Rôle
              </label>
              <div className="bg-[#FAF9F5] border border-[#1A3D2E]/[0.06] rounded-lg px-3 py-2.5 text-[13px] text-[#1F2420] capitalize">
                {user?.role ?? '—'}
              </div>
            </div>
          </div>
          <p className="text-[11px] text-[#6B7F73]">
            Pour modifier votre email de connexion, contactez l'administration.
          </p>
        </div>
      </section>

      {/* Mot de passe */}
      <section className="bg-white border border-[#1A3D2E]/[0.08] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(26,61,46,0.04)]">
        <div className="px-6 py-4 border-b border-[#1A3D2E]/[0.06]">
          <h2 className="font-serif text-lg text-[#1F2420]">Sécurité</h2>
          <p className="text-xs text-[#6B7F73] mt-0.5">
            Changez votre mot de passe. Min. 10 caractères, pas trop simple.
          </p>
        </div>
        <form onSubmit={submitPwd} className="p-6 space-y-4">
          {pwdError && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-xs">
              {pwdError}
            </div>
          )}
          {pwdSuccess && (
            <div className="bg-[#EAF2ED] border border-[#D0E1D7] text-[#1A3D2E] rounded-lg p-3 text-xs">
              ✓ {pwdSuccess}
            </div>
          )}

          <div>
            <label className="block text-[10px] tracking-[0.15em] uppercase text-[#6B7F73] font-semibold mb-1.5">
              Mot de passe actuel
            </label>
            <input
              type="password"
              value={oldPwd}
              onChange={(e) => setOldPwd(e.target.value)}
              autoComplete="current-password"
              className="w-full bg-white border border-[#1A3D2E]/15 rounded-lg px-3 py-2.5 text-[13px] focus:border-[#C9A96E] outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-[10px] tracking-[0.15em] uppercase text-[#6B7F73] font-semibold mb-1.5">
              Nouveau mot de passe
            </label>
            <input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              autoComplete="new-password"
              className="w-full bg-white border border-[#1A3D2E]/15 rounded-lg px-3 py-2.5 text-[13px] focus:border-[#C9A96E] outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-[10px] tracking-[0.15em] uppercase text-[#6B7F73] font-semibold mb-1.5">
              Confirmer le nouveau mot de passe
            </label>
            <input
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              autoComplete="new-password"
              className="w-full bg-white border border-[#1A3D2E]/15 rounded-lg px-3 py-2.5 text-[13px] focus:border-[#C9A96E] outline-none transition-colors"
            />
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={pwdMutation.isPending}
              className="bg-[#1A3D2E] text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#2A5843] disabled:opacity-50 transition-colors"
            >
              {pwdMutation.isPending ? 'Modification…' : 'Modifier le mot de passe'}
            </button>
          </div>
        </form>
      </section>

      {/* Liens utiles */}
      <section className="bg-white border border-[#1A3D2E]/[0.08] rounded-2xl overflow-hidden shadow-[0_1px_3px_rgba(26,61,46,0.04)]">
        <div className="px-6 py-4 border-b border-[#1A3D2E]/[0.06]">
          <h2 className="font-serif text-lg text-[#1F2420]">Ressources</h2>
        </div>
        <div className="divide-y divide-[#1A3D2E]/[0.06]">
          <Link
            to="/vendeur/boutique"
            className="flex items-center justify-between px-6 py-3.5 hover:bg-[#FAF9F5] transition-colors"
          >
            <div>
              <strong className="block text-sm text-[#1F2420]">Ma boutique publique</strong>
              <small className="block text-xs text-[#6B7F73] mt-0.5">
                Nom, description, logo, couverture, catégories
              </small>
            </div>
            <span className="text-[#C9A96E]">→</span>
          </Link>
          <Link
            to="/vendeur/abonnement"
            className="flex items-center justify-between px-6 py-3.5 hover:bg-[#FAF9F5] transition-colors"
          >
            <div>
              <strong className="block text-sm text-[#1F2420]">Abonnement</strong>
              <small className="block text-xs text-[#6B7F73] mt-0.5">
                Formules et limites de produits
              </small>
            </div>
            <span className="text-[#C9A96E]">→</span>
          </Link>
          <Link
            to="/contact"
            className="flex items-center justify-between px-6 py-3.5 hover:bg-[#FAF9F5] transition-colors"
          >
            <div>
              <strong className="block text-sm text-[#1F2420]">Contacter l'administration</strong>
              <small className="block text-xs text-[#6B7F73] mt-0.5">
                Question, problème, demande particulière
              </small>
            </div>
            <span className="text-[#C9A96E]">→</span>
          </Link>
        </div>
      </section>
    </div>
  )
}