export function Announcement() {
  return (
    <div className="bg-[#4A1F58] text-white text-[11px]">
      <div className="shell flex items-center justify-center gap-4 lg:gap-10 py-2.5 flex-wrap">
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4">
            <path d="M1 3h15v13H1z" />
            <path d="M16 8h4l3 3v5h-7" />
            <circle cx="5.5" cy="18.5" r="2" />
            <circle cx="18.5" cy="18.5" r="2" />
          </svg>
          Livraison partout à Djibouti
        </span>
        <span className="hidden md:flex items-center gap-1.5 whitespace-nowrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
          Paiement sécurisé
        </span>
        <span className="hidden md:flex items-center gap-1.5 whitespace-nowrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4">
            <path d="M3 12a9 9 0 1 0 3-6.7" />
            <path d="M3 3v6h6" />
          </svg>
          Retour sous 7 jours
        </span>
        <span className="hidden lg:flex items-center gap-1.5 whitespace-nowrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4">
            <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
            <rect x="2" y="14" width="4" height="6" rx="1" />
            <rect x="18" y="14" width="4" height="6" rx="1" />
          </svg>
          Service client 24/7
        </span>
      </div>
    </div>
  )
}