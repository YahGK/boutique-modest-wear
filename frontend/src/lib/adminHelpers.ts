export const fmtFDJ = (v: string | number | null | undefined) => {
  const n = Number(v ?? 0)
  return `${(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} FDJ`
}

export const fmtEUR = fmtFDJ

export const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export const fmtDateTime = (s?: string | null) =>
  s
    ? new Date(s).toLocaleString('fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'

export function statusColor(status: string): string {
  const s = String(status ?? '').toLowerCase()
  if (/active|approved|approuv|verif|pay|livr|confirm|expedi|paid|resolue|accept|comptabilis/.test(s)) {
    return 'bg-[#edf1e9] text-[#64745c]'
  }
  if (/pending|attente|in_review|examen|preuve|requested|ouverte|en_cours|en_preparation|envoyee/.test(s)) {
    return 'bg-[#f6f0e4] text-[#997448]'
  }
  if (/reject|refus|suspend|annul|rejected|expired|cancel|echec|rembours|expire/.test(s)) {
    return 'bg-[#f7ece9] text-[#a26862]'
  }
  return 'bg-[#f0eeeb] text-[#77716b]'
}

export function statusLabel(status: string, gender: 'm' | 'f' = 'm'): string {
  const map: Record<string, { m: string; f: string }> = {
    // Comptes
    active: { m: 'Actif', f: 'Active' },
    suspended: { m: 'Suspendu', f: 'Suspendue' },
    // Modération
    draft: { m: 'Brouillon', f: 'Brouillon' },
    pending: { m: 'En attente', f: 'En attente' },
    in_review: { m: "En cours d'examen", f: "En cours d'examen" },
    approved: { m: 'Approuvé', f: 'Approuvée' },
    rejected: { m: 'Refusé', f: 'Refusée' },
    archived: { m: 'Archivé', f: 'Archivée' },
    // Rôles
    client: { m: 'Client', f: 'Cliente' },
    vendeur: { m: 'Vendeur', f: 'Vendeuse' },
    manager: { m: 'Gestionnaire', f: 'Gestionnaire' },
    admin: { m: 'Administrateur', f: 'Administratrice' },
    // Commandes
    en_attente_paiement: { m: 'En attente de paiement', f: 'En attente de paiement' },
    preuve_envoyee: { m: 'Preuve envoyée', f: 'Preuve envoyée' },
    paiement_verifie: { m: 'Paiement vérifié', f: 'Paiement vérifié' },
    en_preparation: { m: 'En préparation', f: 'En préparation' },
    expediee: { m: 'Expédiée', f: 'Expédiée' },
    livree: { m: 'Livrée', f: 'Livrée' },
    annulee: { m: 'Annulée', f: 'Annulée' },
    remboursee: { m: 'Remboursée', f: 'Remboursée' },
    confirmee: { m: 'Confirmée', f: 'Confirmée' },
    // Preuves paiement
    en_attente: { m: 'En attente', f: 'En attente' },
    accepte: { m: 'Accepté', f: 'Acceptée' },
    refuse: { m: 'Refusé', f: 'Refusée' },
    // Abonnements
    expired: { m: 'Expiré', f: 'Expirée' },
    cancelled: { m: 'Annulé', f: 'Annulée' },
    // Versements
    requested: { m: 'Demandé', f: 'Demandée' },
    paid: { m: 'Versé', f: 'Versée' },
    // Litiges / retours
    ouverte: { m: 'Ouvert', f: 'Ouverte' },
    en_cours: { m: 'En cours', f: 'En cours' },
    resolue: { m: 'Résolu', f: 'Résolue' },
    rejetee: { m: 'Rejeté', f: 'Rejetée' },
    demandee: { m: 'Demandé', f: 'Demandée' },
    approuvee: { m: 'Approuvé', f: 'Approuvée' },
    refusee: { m: 'Refusé', f: 'Refusée' },
    recue: { m: 'Reçu', f: 'Reçue' },
    remboursee_ret: { m: 'Remboursé', f: 'Remboursée' },
  }
  return map[status]?.[gender] ?? status
}