import { statusColor, statusLabel } from '../../lib/adminHelpers'

export function StatusPill({
  status,
  gender = 'm',
}: {
  status: string
  gender?: 'm' | 'f'
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap ${statusColor(
        status
      )}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {statusLabel(status, gender)}
    </span>
  )
}