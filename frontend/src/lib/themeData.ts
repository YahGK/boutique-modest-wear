import type { ThemeKey } from './types'

export interface ThemeHero {
  kicker: string
  titleHTML: string
  description: string
  note: string
  index: string
  image: string
}

export const HERO_BY_THEME: Record<ThemeKey, ThemeHero> = {
  femme: {
    kicker: 'Collection femme · nouvelle saison',
    titleHTML: 'L\'élégance<br>en toute <em class="italic text-accent">liberté.</em>',
    description: 'Des pièces choisies avec soin, des matières agréables et des lignes intemporelles. Composez un style qui vous ressemble.',
    note: 'La beauté des essentiels.',
    index: 'Édition 01 · Femme',
    image: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1500&q=85',
  },
  homme: {
    kicker: 'Collection homme · lignes essentielles',
    titleHTML: 'Le style<br>comme <em class="italic text-accent">signature.</em>',
    description: 'Des coupes nettes, des matières confortables et des pièces faciles à porter, du quotidien aux occasions spéciales.',
    note: 'La simplicité a du caractère.',
    index: 'Édition 02 · Homme',
    image: 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=1500&q=85',
  },
  enfant: {
    kicker: 'Collection enfant · douceur & confort',
    titleHTML: 'Grandir avec<br><em class="italic text-accent">de l\'allure.</em>',
    description: 'Des vêtements confortables et faciles à vivre, pensés pour accompagner les enfants dans toutes leurs aventures.',
    note: 'Le confort avant tout.',
    index: 'Édition 03 · Enfant',
    image: 'https://images.unsplash.com/photo-1503919005314-30d93d07d823?auto=format&fit=crop&w=1500&q=85',
  },
  accessoire: {
    kicker: 'Accessoires · les détails qui changent tout',
    titleHTML: 'Le détail<br>fait <em class="italic text-accent">la différence.</em>',
    description: 'Des accessoires choisis pour compléter une silhouette, offrir une jolie attention ou affirmer votre style.',
    note: 'Tout est dans le détail.',
    index: 'Édition 04 · Accessoires',
    image: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1500&q=85',
  },
  cosmetique_naturel: {
    kicker: 'Beauté naturelle · soins & rituels',
    titleHTML: 'Revenir à<br>l\'essentiel <em class="italic text-accent">naturel.</em>',
    description: 'Une sélection de soins et de rituels inspirés par la simplicité, avec des formules et des ingrédients à découvrir.',
    note: 'Un rituel tout en douceur.',
    index: 'Édition 05 · Naturel',
    image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=1500&q=85',
  },
  cosmetique_industriel: {
    kicker: 'Beauté & parfums · sélection',
    titleHTML: 'L\'audace<br>des <em class="italic text-accent">signatures.</em>',
    description: 'Parfums et essentiels beauté réunis dans une sélection moderne, pensée pour exprimer toutes les facettes de votre personnalité.',
    note: 'Affirmez votre signature.',
    index: 'Édition 06 · Beauté',
    image: 'https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?auto=format&fit=crop&w=1500&q=85',
  },
}

export const FALLBACK_IMAGE_BY_THEME: Record<ThemeKey, string> = {
  femme: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80',
  homme: 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=800&q=80',
  enfant: 'https://images.unsplash.com/photo-1503919005314-30d93d07d823?auto=format&fit=crop&w=800&q=80',
  accessoire: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=800&q=80',
  cosmetique_naturel: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=800&q=80',
  cosmetique_industriel: 'https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?auto=format&fit=crop&w=800&q=80',
}

export const THEME_LABEL: Record<ThemeKey, string> = {
  femme: 'Femme',
  homme: 'Homme',
  enfant: 'Enfant',
  accessoire: 'Accessoires',
  cosmetique_naturel: 'Beauté naturelle',
  cosmetique_industriel: 'Beauté & parfums',
}