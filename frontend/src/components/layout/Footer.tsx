import { Link } from 'react-router-dom'

export function Footer() {
  return (
    <footer className="bg-[#2A1435] text-white pt-14 pb-6 mt-16">
      <div className="shell">
        <div className="grid grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr] gap-8 lg:gap-12 pb-10 border-b border-white/10">
          <div className="col-span-2 lg:col-span-1">
            <div className="font-display text-[28px] lg:text-[32px] font-medium mb-3">
              Modest <span className="text-[#FFB800]">Wear</span>
            </div>
            <p className="max-w-[300px] text-white/65 text-[13px] leading-[1.85]">
              Maison de mode pudique. Une sélection de pièces élégantes et raffinées, pensée pour chaque moment de votre quotidien.
            </p>
          </div>
          <div>
            <h4 className="font-sans text-[10px] font-bold tracking-[.2em] uppercase text-[#FFB800] mb-4">Boutique</h4>
            <Link to="/boutique?genre=femme" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Femme</Link>
            <Link to="/boutique?genre=homme" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Homme</Link>
            <Link to="/boutique?genre=enfant" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Enfant</Link>
            <Link to="/boutique" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Tout voir</Link>
          </div>
          <div>
            <h4 className="font-sans text-[10px] font-bold tracking-[.2em] uppercase text-[#FFB800] mb-4">Aide</h4>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Contact</Link>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">FAQ</Link>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Livraison & retours</Link>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Guide des tailles</Link>
          </div>
          <div>
            <h4 className="font-sans text-[10px] font-bold tracking-[.2em] uppercase text-[#FFB800] mb-4">Maison</h4>
            <Link to="/" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Notre histoire</Link>
            <Link to="/devenir-vendeur" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Devenir vendeur</Link>
            <Link to="/boutiques" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Nos boutiques</Link>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-[#FFB800]">Presse</Link>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-4 pt-5 text-white/50 text-[11px] tracking-[.08em]">
          <span>© 2026 Modest Wear. Tous droits réservés.</span>
          <span>Instagram · Facebook · WhatsApp</span>
        </div>
      </div>
    </footer>
  )
}