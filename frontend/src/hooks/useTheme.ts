import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { ThemeKey } from '../lib/types'

const VALID_THEMES: ThemeKey[] = [
  'femme',
  'homme',
  'enfant',
  'accessoire',
  'cosmetique_naturel',
  'cosmetique_industriel',
]

export function useTheme() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTheme = searchParams.get('theme') as ThemeKey | null
  const theme: ThemeKey = rawTheme && VALID_THEMES.includes(rawTheme) ? rawTheme : 'femme'

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function setTheme(next: ThemeKey) {
    const params = new URLSearchParams(searchParams)
    params.set('theme', next)
    setSearchParams(params, { replace: true })
  }

  return { theme, setTheme }
}
