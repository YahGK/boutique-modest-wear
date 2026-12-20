import type { ThemeKey } from './types'

// Contenu ?ditorial par th?me (hero + notes)
// Ce n'est pas dans l'API ? c'est du contenu de marque, statique c?t? front.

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
    kicker: 'Collection femme ? nouvelle saison',
    titleHTML: 'L??l?gance<br>en toute <em>libert?.</em>',
    description:
      'Des pi?ces choisies avec soin, des mati?res agr?ables et des lignes intemporelles. Composez un style qui vous ressemble.',
    note: 'La beaut? des essentiels.',
    index: '?dition 01 ? Femme',
    image:
      'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1500&q=85',
  },
  homme: {
    kicker: 'Collection homme ? lignes essentielles',
    titleHTML: 'Le style<br>comme <em>signature.</em>',
    description:
      'Des coupes nettes, des mati?res confortables et des pi?ces faciles ? porter, du quotidien aux occasions sp?ciales.',
    note: 'La simplicit? a du caract?re.',
    index: '?dition 02 ? Homme',
    image:
      'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=1500&q=85',
  },
  enfant: {
    kicker: 'Collection enfant ? douceur & confort',
    titleHTML: 'Grandir avec<br><em>de l?allure.</em>',
    description:
      'Des v?tements confortables et faciles ? vivre, pens?s pour accompagner les enfants dans toutes leurs aventures.',
    note: 'Le confort avant tout.',
    index: '?dition 03 ? Enfant',
    image:
      'https://images.unsplash.com/photo-1503919005314-30d93d07d823?auto=format&fit=crop&w=1500&q=85',
  },
  accessoire: {
    kicker: 'Accessoires ? les d?tails qui changent tout',
    titleHTML: 'Le d?tail<br>fait <em>la diff?rence.</em>',
    description:
      'Des accessoires choisis pour compl?ter une silhouette, offrir une jolie attention ou affirmer votre style.',
    note: 'Tout est dans le d?tail.',
    index: '?dition 04 ? Accessoires',
    image:
      'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1500&q=85',
  },
  cosmetique_naturel: {
    kicker: 'Beaut? naturelle ? soins & rituels',
    titleHTML: 'Revenir ?<br>l?essentiel <em>naturel.</em>',
    description:
      'Une s?lection de soins et de rituels inspir?s par la simplicit?, avec des formules et des ingr?dients ? d?couvrir.',
    note: 'Un rituel tout en douceur.',
    index: '?dition 05 ? Naturel',
    image:
      'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=1500&q=85',
  },
  cosmetique_industriel: {
    kicker: 'Beaut? & parfums ? s?lection',
    titleHTML: 'L?audace<br>des <em>signatures.</em>',
    description:
      'Parfums et essentiels beaut? r?unis dans une s?lection moderne, pens?e pour exprimer toutes les facettes de votre personnalit?.',
    note: 'Affirmez votre signature.',
    index: '?dition 06 ? Beaut?',
    image:
      'https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?auto=format&fit=crop&w=1500&q=85',
  },
}

// Image de fallback par th?me (quand un produit n'a pas de main_image)
export const FALLBACK_IMAGE_BY_THEME: Record<ThemeKey, string> = {
  femme:
    'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80',
  homme:
    'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=800&q=80',
  enfant:
    'https://images.unsplash.com/photo-1503919005314-30d93d07d823?auto=format&fit=crop&w=800&q=80',
  accessoire:
    'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=800&q=80',
  cosmetique_naturel:
    'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=800&q=80',
  cosmetique_industriel:
    'https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?auto=format&fit=crop&w=800&q=80',
}

// Labels humains pour le s?lecteur de th?me
export const THEME_LABEL: Record<ThemeKey, string> = {
  femme: 'Femme',
  homme: 'Homme',
  enfant: 'Enfant',
  accessoire: 'Accessoires',
  cosmetique_naturel: 'Beaut? naturelle',
  cosmetique_industriel: 'Beaut? & parfums',
}
