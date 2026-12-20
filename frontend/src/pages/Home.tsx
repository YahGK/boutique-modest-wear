import { Link } from 'react-router-dom'
import { HERO_BY_THEME } from '../lib/themeData'
import { useTheme } from '../hooks/useTheme'
import { useProductsByTheme, useCategoriesByTheme } from '../hooks/useProducts'
import { ProductCard } from '../components/product/ProductCard'

export function Home() {
  const { theme } = useTheme()
  const hero = HERO_BY_THEME[theme]
  const { data: productsData, isLoading: productsLoading } = useProductsByTheme(theme)
  const { data: categories } = useCategoriesByTheme(theme)

  const products = productsData?.results ?? []

  return (
    <main>
      {/* HERO */}
      <section className="shell pt-6">
        <div className="min-h-[550px] grid grid-cols-[.88fr_1.12fr] bg-[#e8dfd3] overflow-hidden max-md:flex max-md:flex-col-reverse max-md:min-h-0">
          <div className="p-[clamp(34px,5vw,76px)] flex flex-col justify-center items-start relative z-[1]">
            <div className="flex items-center gap-2.5 text-[#776c60] text-[9px] font-bold tracking-[.2em] uppercase before:content-[''] before:w-[25px] before:h-px before:bg-accent">
              {hero.kicker}
            </div>
            <h1
              className="mt-6 mb-4 max-w-[510px] font-display font-medium text-[clamp(43px,5vw,72px)] leading-[1.02] tracking-[-1.8px] text-[#29241f]"
              dangerouslySetInnerHTML={{ __html: hero.titleHTML }}
            />
            <p className="max-w-[360px] text-[#6d6258] text-[13px] leading-[1.9]">
              {hero.description}
            </p>
            <div className="mt-8 flex items-center gap-3 flex-wrap">
              <Link
                to={`/boutique?theme=${theme}`}
                className="min-h-[46px] inline-flex items-center justify-center gap-4 px-5 bg-[#28231f] text-white border border-[#28231f] text-[9px] font-bold tracking-[.14em] uppercase hover:bg-accent hover:border-accent transition"
              >
                Decouvrir la collection <span>?</span>
              </Link>
              <a
                href="#collections"
                className="min-h-[46px] inline-flex items-center justify-center px-5 bg-transparent text-[#28231f] border border-[#28231f] text-[9px] font-bold tracking-[.14em] uppercase hover:bg-[#28231f] hover:text-white transition"
              >
                Explorer les univers
              </a>
            </div>
          </div>

          <div className="min-h-[550px] relative bg-[#c9b8a5] overflow-hidden max-md:min-h-[390px] max-md:h-[390px]">
            <img
              src={hero.image}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
              style={{ objectPosition: 'center 35%' }}
            />
            <span className="absolute top-5 right-5 z-[2] px-2.5 py-2 bg-[#fffdf0e8] text-[#494037] text-[9px] tracking-[.17em] uppercase">
              {hero.index}
            </span>
            <div className="absolute z-[2] right-6 bottom-6 text-white font-display italic text-[21px] text-right drop-shadow">
              {hero.note}
            </div>
          </div>
        </div>
      </section>

      {/* B?N?FICES */}
      <section className="shell grid grid-cols-4 mb-3 border-b border-line max-sm:grid-cols-2" aria-label="Les avantages">
        {[
          { icon: 'truck', title: 'Livraison suivie', sub: '? domicile ou en point relais' },
          { icon: 'return', title: 'Retours simplifi?s', sub: 'Selon nos conditions de retour' },
          { icon: 'shield', title: 'Paiement v?rifi?', sub: 'Un parcours de commande s?curis?' },
          { icon: 'chat', title: '? votre ?coute', sub: 'Une ?quipe disponible pour vous' },
        ].map((b) => (
          <div
            key={b.title}
            className="min-h-[90px] flex items-center justify-center gap-3 p-4 border-r border-line last:border-r-0 max-sm:justify-start max-sm:min-h-[75px]"
          >
            <span className="text-accent text-2xl">?</span>
            <div>
              <strong className="block text-[10px] tracking-[.08em] uppercase">{b.title}</strong>
              <span className="block mt-0.5 text-muted text-[10px]">{b.sub}</span>
            </div>
          </div>
        ))}
      </section>

      {/* PRODUITS */}
      <section className="shell py-20 max-sm:py-14">
        <div className="flex items-end justify-between gap-6 mb-8 max-md:block">
          <div>
            <div className="text-accent text-[9px] font-bold tracking-[.2em] uppercase">
              Nos coups de c?ur
            </div>
            <h2 className="mt-2 font-display font-medium text-[clamp(32px,3.5vw,46px)] leading-[1.08] tracking-[-.8px]">
              Les pi?ces <em className="text-accent">du moment.</em>
            </h2>
          </div>
          <div className="max-w-[320px] text-right max-md:text-left max-md:mt-3">
            <p className="text-muted text-[12px] leading-[1.8]">
              Une s?lection de pi?ces pens?es pour accompagner chaque moment avec allure.
            </p>
            <Link
              to={`/boutique?theme=${theme}`}
              className="inline-flex items-center gap-3 pb-1 mt-3 border-b border-accent text-[9px] font-bold tracking-[.13em] uppercase"
            >
              Voir toute la selection <span className="text-accent text-[17px] leading-[10px]">?</span>
            </Link>
          </div>
        </div>

        {productsLoading ? (
          <div className="text-center text-muted py-10">Chargement?</div>
        ) : products.length === 0 ? (
          <div className="p-9 text-center text-muted bg-surface">
            Aucun produit dans cet univers pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-[22px] max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-6 max-sm:gap-x-3">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} theme={theme} />
            ))}
          </div>
        )}
      </section>

      {/* COLLECTIONS */}
      <section className="shell py-20 pt-5 max-sm:py-14" id="collections">
        <div className="flex items-end justify-between gap-6 mb-8">
          <div>
            <div className="text-accent text-[9px] font-bold tracking-[.2em] uppercase">
              Trouvez votre univers
            </div>
            <h2 className="mt-2 font-display font-medium text-[clamp(32px,3.5vw,46px)] leading-[1.08] tracking-[-.8px]">
              Une collection, <em className="text-accent">mille fa?ons d'?tre.</em>
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 max-md:grid-cols-2 max-sm:grid-cols-1">
          {[
            { label: 'Femme', sub: '?elegance au quotidien', theme: 'femme' },
            { label: 'Homme', sub: 'Style et caractere', theme: 'homme' },
            { label: 'Enfant', sub: 'Confort et douceur', theme: 'enfant' },
          ].map((c) => (
            <Link
              key={c.theme}
              to={`/?theme=${c.theme}`}
              className="relative min-h-[360px] overflow-hidden bg-accent-soft group max-sm:min-h-[260px]"
            >
              <img
                src={HERO_BY_THEME[c.theme as keyof typeof HERO_BY_THEME].image}
                alt=""
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-x-0 bottom-0 top-2/5 bg-gradient-to-t from-black/65 to-transparent" />
              <div className="absolute z-[2] bottom-6 left-6 text-white">
                <small className="text-[9px] tracking-[.18em] uppercase">{c.sub}</small>
                <h3 className="mt-1.5 mb-2.5 font-display text-[31px] font-medium">{c.label}</h3>
                <span className="text-[9px] font-bold tracking-[.14em] uppercase border-b border-white pb-1">
                  Explorer la collection ?
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ?DITORIAL */}
      <section className="shell py-20 pt-2.5 max-sm:py-14">
        <div className="grid grid-cols-[1.05fr_.95fr] min-h-[480px] bg-[#e9e1d6] max-md:grid-cols-1">
          <div className="min-h-[420px] overflow-hidden max-md:h-[330px]">
            <img
              src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1200&q=85"
              alt="D?tail d'une silhouette de mode"
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center items-start p-[clamp(35px,6vw,78px)]">
            <div className="text-accent text-[9px] font-bold tracking-[.2em] uppercase">
              L'esprit de la maison
            </div>
            <h2 className="mt-3.5 mb-3.5 max-w-[440px] font-display font-medium text-[clamp(34px,4vw,51px)] leading-[1.08]">
              Moins, mais mieux. <em className="text-accent">Et toujours avec style.</em>
            </h2>
            <p className="max-w-[390px] text-[#6b6259] text-[12px] leading-[2]">
              Nous croyons aux v?tements qui traversent les saisons : des coupes soign?es,
              des mati?res agr?ables et des d?tails qui font la diff?rence. D?couvrez une
              s?lection pens?e pour durer et vous accompagner.
            </p>
            <Link
              to="/contact"
              className="mt-8 min-h-[46px] inline-flex items-center justify-center gap-4 px-5 bg-[#28231f] text-white border border-[#28231f] text-[9px] font-bold tracking-[.14em] uppercase hover:bg-accent hover:border-accent transition"
            >
              Decouvrir la maison <span>?</span>
            </Link>
          </div>
        </div>
      </section>

      {/* NEWSLETTER */}
      <section className="py-16 px-6 bg-accent-soft text-center max-sm:py-12">
        <div className="text-accent text-[9px] font-bold tracking-[.2em] uppercase">
          La lettre de la maison
        </div>
        <h2 className="mt-2 mb-2 font-display font-medium text-[clamp(30px,3vw,40px)]">
          Une touche d'elegance dans votre bo?te mail.
        </h2>
        <p className="mx-auto mb-6 max-w-[420px] text-muted text-[12px]">
          Recevez nos nouveaut?s, nos inspirations et nos offres en avant-premi?re.
        </p>
        <form
          className="flex w-full max-w-[440px] mx-auto border-b border-[#8d8174]"
          onSubmit={(e) => e.preventDefault()}
        >
          <input
            type="email"
            placeholder="Votre adresse e-mail"
            aria-label="Votre adresse e-mail"
            required
            className="flex-1 min-w-0 px-1 py-3 bg-transparent outline-none text-[12px] text-ink"
          />
          <button
            type="submit"
            className="pr-1 pl-3.5 text-[9px] font-bold tracking-[.13em] uppercase"
          >
            Je m'inscris ?
          </button>
        </form>
      </section>
    </main>
  )
}
