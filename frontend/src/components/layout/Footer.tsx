import { Link } from 'react-router-dom'

export function Footer() {
  return (
    <footer className="bg-ink text-paper pt-16 pb-6 mt-10">
      <div className="shell">
        <div className="grid grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr] gap-8 lg:gap-12 pb-10 border-b border-white/10">
          <div className="col-span-2 lg:col-span-1">
            <div className="font-display text-[28px] lg:text-[32px] font-medium mb-4">
              Maison <em className="italic text-accent">Modest</em>
            </div>
            <p className="max-w-[300px] text-white/65 text-[13px] leading-[1.85]">
              Maison de mode pudique. Une sélection de pièces élégantes et raffinées, pensée pour chaque moment de votre quotidien.
            </p>
          </div>
          <div>
            <h4 className="font-sans text-[10px] font-bold tracking-[.2em] uppercase text-accent mb-4">Boutique</h4>
            <Link to="/boutique?genre=femme" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Femme</Link>
            <Link to="/boutique?genre=homme" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Homme</Link>
            <Link to="/boutique?genre=enfant" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Enfant</Link>
            <Link to="/boutique?category=accessoire" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Accessoires</Link>
          </div>
          <div>
            <h4 className="font-sans text-[10px] font-bold tracking-[.2em] uppercase text-accent mb-4">Aide</h4>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Contact</Link>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">FAQ</Link>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Livraison & retours</Link>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Guide des tailles</Link>
          </div>
          <div>
            <h4 className="font-sans text-[10px] font-bold tracking-[.2em] uppercase text-accent mb-4">Maison</h4>
            <Link to="/" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Notre histoire</Link>
            <Link to="/devenir-vendeur" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Devenir vendeur</Link>
            <Link to="/boutique" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Nos boutiques</Link>
            <Link to="/contact" className="block py-1.5 text-white/75 text-[13px] hover:text-accent">Presse</Link>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-4 pt-5 text-white/50 text-[11px] tracking-[.08em]">
          <span>© 2026 Maison Modest. Tous droits réservés.</span>
          <span>Instagram · Facebook · WhatsApp</span>
        </div>
      </div>
    </footer>
  )
}