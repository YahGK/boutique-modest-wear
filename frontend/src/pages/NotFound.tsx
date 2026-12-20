import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <section className="shell py-32 text-center">
      <h1 className="font-display text-[clamp(60px,10vw,120px)] leading-none">404</h1>
      <p className="mt-4 text-muted">Cette page n'existe pas.</p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center gap-4 px-5 py-3 bg-ink text-white border border-ink text-[9px] font-bold tracking-[.14em] uppercase hover:bg-accent hover:border-accent transition"
      >
        Retour ? l'accueil <span>?</span>
      </Link>
    </section>
  )
}
