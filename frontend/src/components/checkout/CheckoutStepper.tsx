interface Props {
  current: 'panier' | 'livraison' | 'paiement' | 'verification'
}

const ORDER = ['panier', 'livraison', 'paiement', 'verification'] as const

const STEPS = [
  { key: 'panier', num: 1, label: 'Panier' },
  { key: 'livraison', num: 2, label: 'Livraison' },
  { key: 'paiement', num: 3, label: 'Paiement' },
  { key: 'verification', num: 4, label: 'Vérification' },
] as const

export function CheckoutStepper({ current }: Props) {
  const currentIdx = ORDER.indexOf(current)

  return (
    <div className="mb-6 md:mb-8">
      <ol className="flex items-center gap-1 md:gap-3 overflow-x-auto pb-1">
        {STEPS.map((step, i) => {
          const isDone = i < currentIdx
          const isActive = i === currentIdx

          return (
            <li key={step.key} className="flex items-center gap-1 md:gap-2 flex-1 min-w-0">
              <div className="flex items-center gap-1.5 md:gap-2 min-w-0 shrink-0">
                <span
                  className={`w-6 h-6 md:w-7 md:h-7 shrink-0 grid place-items-center text-[10px] md:text-[11px] font-bold rounded-full border ${
                    isDone
                      ? 'bg-[#1A3D2E] border-[#1A3D2E] text-white'
                      : isActive
                      ? 'bg-[#C9A96E] border-[#C9A96E] text-[#1A3D2E]'
                      : 'bg-white border-[#E5E0D3] text-[#6B7F73]'
                  }`}
                >
                  {isDone ? '\u2713' : step.num}
                </span>
                <span
                  className={`text-[10px] md:text-[12px] whitespace-nowrap ${
                    isActive
                      ? 'font-semibold text-[#1A3D2E]'
                      : isDone
                      ? 'text-[#3C5547]'
                      : 'text-[#6B7F73]'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`flex-1 h-[2px] min-w-[10px] md:min-w-[16px] ${
                    isDone ? 'bg-[#1A3D2E]' : 'bg-[#E5E0D3]'
                  }`}
                />
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}