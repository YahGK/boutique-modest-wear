import { Link } from 'react-router-dom'
import { useTheme } from '../hooks/useTheme'
import { useProductsByTheme } from '../hooks/useProducts'
import { ProductCard } from '../components/product/ProductCard'
import { HERO_BY_THEME } from '../lib/themeData'

export function Home() {
  const { theme } = useTheme()
  const { data: productsData, isLoading } = useProductsByTheme(theme)
  const products = productsData?.results ?? []
  const hero = HERO_BY_THEME[theme]

  return (
    <main>
      {/* HERO */}
      <section className="pt-6 pb-0">
        <div className="shell">
          <div className="grid lg:grid-cols-[1fr_1.2fr] min-h-[580px] bg-paper-warm border border-line overflow-hidden">
            <div className="p-8 lg:p-[clamp(40px,6vw,80px)] flex flex-col justify-center gap-5">
              <div className="inline-flex items-center gap-3 text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark before:content-[''] before:w-8 before:h-px before:bg-accent">
                {hero?.kicker || 'Collection 2026'}
              </div>
              <h1
                className="font-display font-normal text-[clamp(40px,6vw,78px)] leading-[1] tracking-[-.03em]"
                dangerouslySetInnerHTML={{
                  __html: hero?.titleHTML || "L'élégance<br>sans <em class='italic text-accent'>compromis.</em>",
                }}
              />
              <p className="max-w-[420px] text-muted text-[14px] leading-[1.85]">
                {hero?.description ||
                  'Des pièces choisies avec soin, des matières nobles et des lignes intemporelles. Une mode pudique et raffinée, pour chaque moment de votre vie.'}
              </p>
              <div className="flex flex-wrap gap-3 mt-2">
                <Link to="/boutique" className="btn">
                  Découvrir la collection
                </Link>
                <a href="#categories" className="btn btn-outline">
                  Explorer les univers
                </a>
              </div>
            </div>

            <div className="relative bg-paper-warm overflow-hidden min-h-[360px] lg:min-h-0">
              <img
                src={hero?.image || 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1200&q=85'}
                alt="Collection Maison Modest"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/35" />
              <span className="absolute top-6 left-6 bg-accent text-ink px-3 py-2 text-[10px] font-bold tracking-[.16em] uppercase">
                {hero?.index || 'Édition 2026'}
              </span>
              <div className="absolute bottom-7 right-7 text-white font-display italic text-[22px] text-right drop-shadow-[0_2px_20px_rgba(0,0,0,.5)]">
                {hero?.note || 'La beauté des essentiels.'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CATÉGORIES */}
      <section id="categories" className="py-14 lg:py-[88px]">
        <div className="shell">
          <div className="flex flex-wrap lg:flex-nowrap items-end justify-between gap-4 lg:gap-6 mb-8 lg:mb-10">
            <div>
              <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
                — Univers
              </div>
              <h2 className="font-display font-normal text-[clamp(32px,4vw,52px)] leading-[1.05] tracking-[-.02em]">
                Pour <em className="italic text-accent">chaque</em> moment.
              </h2>
            </div>
            <p className="max-w-[380px] text-[13px] leading-[1.75] text-muted">
              Du quotidien aux grandes occasions, une sélection pensée pour la pudeur et le raffinement.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-5">
            {[
              { label: 'Femme', sub: 'Élégance au quotidien', genre: 'femme',
                img: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=80' },
              { label: 'Homme', sub: 'Style et caractère', genre: 'homme',
                img: 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=80' },
              { label: 'Enfant', sub: 'Confort et douceur', genre: 'enfant',
                img: 'https://images.unsplash.com/photo-1503919005314-30d93d07d823?auto=format&fit=crop&w=900&q=80' },
            ].map((c) => (
              <Link
                key={c.genre}
                to={`/boutique?genre=${c.genre}`}
                className="relative aspect-[4/5] overflow-hidden bg-paper-warm group border border-line"
              >
                <img
                  src={c.img}
                  alt={c.label}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-[700ms] group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/70" />
                <div className="absolute bottom-4 left-4 right-4 lg:bottom-6 lg:left-6 lg:right-6 text-white z-10">
                  <small className="block text-[10px] tracking-[.2em] uppercase opacity-90 mb-1.5">{c.sub}</small>
                  <h3 className="font-display font-medium text-[22px] lg:text-[32px] leading-none mb-2.5">{c.label}</h3>
                  <span className="text-[10px] font-bold tracking-[.16em] uppercase border-b border-accent pb-1">
                    Explorer ↗
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* PRODUITS */}
      <section className="py-14 lg:py-[88px] bg-surface-alt">
        <div className="shell">
          <div className="flex flex-wrap lg:flex-nowrap items-end justify-between gap-4 lg:gap-6 mb-8 lg:mb-10">
            <div>
              <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-3">
                — Sélection
              </div>
              <h2 className="font-display font-normal text-[clamp(32px,4vw,52px)] leading-[1.05] tracking-[-.02em]">
                Les pièces <em className="italic text-accent">du moment.</em>
              </h2>
            </div>
            <Link to="/boutique" className="text-link">
              Tout voir <span>→</span>
            </Link>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-[3/4] bg-paper-warm animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="store-empty">
              <h2>Aucun produit pour l'instant</h2>
              <p>Le catalogue sera bientôt disponible.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
              {products.slice(0, 8).map((p) => (
                <ProductCard key={p.id} product={p} theme={theme} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ÉDITORIAL */}
      <section className="py-14 lg:py-[88px]">
        <div className="shell">
          <div className="grid lg:grid-cols-[1.05fr_1fr] bg-paper-warm border border-line min-h-[480px]">
            <div className="relative overflow-hidden min-h-[280px] lg:min-h-[400px]">
              <img
                src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1200&q=85"
                alt="Esprit Maison Modest"
                className="absolute inset-0 w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-center gap-4 p-[clamp(32px,5vw,64px)]">
              <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark">
                — L'esprit de la maison
              </div>
              <h2 className="font-display font-normal text-[clamp(28px,3.5vw,44px)] leading-[1.05]">
                Moins, mais mieux.<br />
                <em className="italic text-accent">Et toujours avec style.</em>
              </h2>
              <p className="max-w-[420px] text-muted text-[14px] leading-[1.85]">
                Nous croyons aux vêtements qui traversent les saisons : des coupes soignées, des matières agréables et des détails qui font la différence. Découvrez une sélection pensée pour durer.
              </p>
              <Link to="/boutique" className="btn btn-gold self-start mt-2">
                Découvrir la maison
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* NEWSLETTER */}
      <section className="bg-ink text-paper py-16 px-4 text-center">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent mb-3">
          — La lettre de la maison
        </div>
        <h2 className="font-display font-normal text-[clamp(28px,3.5vw,40px)] leading-[1.15] mb-3">
          Une touche d'élégance<br />
          <em className="italic text-accent">dans votre boîte mail.</em>
        </h2>
        <p className="text-white/75 text-[14px] max-w-[420px] mx-auto mb-6">
          Recevez nos nouveautés, nos inspirations et nos offres en avant-première.
        </p>
        <form
          className="flex max-w-[480px] mx-auto border-b border-accent"
          onSubmit={(e) => e.preventDefault()}
        >
          <input
            type="email"
            placeholder="Votre adresse e-mail"
            required
            className="flex-1 py-3.5 px-1.5 bg-transparent border-none text-paper text-[14px] outline-none placeholder:text-white/40"
          />
          <button
            type="submit"
            className="px-2 py-0 pl-4 bg-transparent text-accent font-sans text-[11px] font-bold tracking-[.16em] uppercase hover:text-accent-light transition-colors"
          >
            S'inscrire →
          </button>
        </form>
      </section>
    </main>
  )
}