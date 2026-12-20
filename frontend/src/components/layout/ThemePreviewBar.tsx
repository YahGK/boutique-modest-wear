import { THEME_LABEL } from '../../lib/themeData'
import type { ThemeKey } from '../../lib/types'
import { useTheme } from '../../hooks/useTheme'

const DOTS: Record<ThemeKey, string> = {
  femme: '#a65f49',
  homme: '#92704d',
  enfant: '#c28e39',
  accessoire: '#77716c',
  cosmetique_naturel: '#788b6e',
  cosmetique_industriel: '#777777',
}

const ALL: ThemeKey[] = [
  'femme',
  'homme',
  'enfant',
  'accessoire',
  'cosmetique_naturel',
  'cosmetique_industriel',
]

export function ThemePreviewBar() {
  const { theme, setTheme } = useTheme()

  return (
    <div className="bg-[#e9e4da] border-b border-line">
      <div className="shell min-h-[43px] flex items-center justify-between gap-4 py-1.5">
        <span className="text-[#746b60] text-[9px] font-bold tracking-[.16em] uppercase whitespace-nowrap">
          Aper?u des univers
        </span>
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Choisir un univers">
          {ALL.map((t) => {
            const active = t === theme
            return (
              <button
                key={t}
                onClick={() => setTheme(t)}
                className={`rounded-full px-3 py-1.5 text-[10px] transition border ${
                  active
                    ? 'bg-[#fffdf9] text-[#26221e] border-[#d8d0c5]'
                    : 'bg-transparent text-[#625c54] border-transparent hover:bg-[#fffdf9]'
                }`}
              >
                <i
                  className="inline-block w-[7px] h-[7px] rounded-full mr-1.5 align-middle"
                  style={{ background: DOTS[t] }}
                />
                {THEME_LABEL[t]}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
