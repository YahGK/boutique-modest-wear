import { Link } from 'react-router-dom'

export function Footer() {
  return (
    <footer className="bg-[#25231f] text-[#f7f3eb] pt-14 pb-5">
      <div className="shell">
        <div className="grid grid-cols-[2fr_1fr_1fr_1fr] gap-10 pb-10 border-b border-white/15 max-md:grid-cols-[1.5fr_1fr_1fr] max-sm:grid-cols-2 max-sm:gap-6">
          <div className="max-sm:col-span-2">
            <div className="font-display text-[30px] leading-none">
              Maison <span className="text-[#d09b80] italic">Modest</span>
            </div>
            <p className="mt-4 max-w-[275px] text-[#c0b9af] text-[11px] leading-[1.9]">
              Une maison de mode d?di?e aux essentiels ?l?gants, aux belles mati?res et ? un style qui vous ressemble.
            </p>
          </div>
          <div>
            <h4 className="mb-4 text-[#d5ad94] text-[9px] tracking-[.16em] uppercase">La boutique</h4>
            <Link to="/?theme=femme" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Femme</Link>
            <Link to="/?theme=homme" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Homme</Link>
            <Link to="/?theme=enfant" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Enfant</Link>
            <Link to="/?theme=accessoire" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Accessoires</Link>
          </div>
          <div>
            <h4 className="mb-4 text-[#d5ad94] text-[9px] tracking-[.16em] uppercase">Besoin d'aide ?</h4>
            <Link to="/contact" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Nous contacter</Link>
            <Link to="/contact" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Livraison & retours</Link>
            <Link to="/contact" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Guide des tailles</Link>
            <Link to="/contact" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Questions fr?quentes</Link>
          </div>
          <div className="max-md:hidden max-sm:block">
            <h4 className="mb-4 text-[#d5ad94] text-[9px] tracking-[.16em] uppercase">Informations</h4>
            <Link to="/contact" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">? propos</Link>
            <Link to="/contact" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Confidentialit?</Link>
            <Link to="/contact" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Conditions g?n?rales</Link>
            <Link to="/contact" className="block my-2 text-[#c9c2b9] text-[11px] hover:text-white">Cookies</Link>
          </div>
        </div>
        <div className="flex justify-between gap-4 pt-4 border-t border-white/15 text-[#a9a198] text-[9px] max-sm:flex-col">
          <span>? 2026 Maison Modest. Tous droits r?serv?s.</span>
          <span>Instagram&nbsp;&nbsp; ? &nbsp;&nbsp;Facebook&nbsp;&nbsp; ? &nbsp;&nbsp;Contact</span>
        </div>
      </div>
    </footer>
  )
}
