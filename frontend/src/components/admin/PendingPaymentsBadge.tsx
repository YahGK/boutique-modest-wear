import { usePendingPaymentsCount } from '../../hooks/usePendingPaymentsCount'

export function PendingPaymentsBadge() {
  const count = usePendingPaymentsCount()
  if (!count) return null
  return (
    <span className="ml-auto inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-ink text-[10px] font-bold">
      {count > 99 ? '99+' : count}
    </span>
  )
}
