import type { ReactNode } from 'react'

interface Props {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: ReactNode
  className?: string
}

export function AdminFormField({ label, required, error, hint, children, className = '' }: Props) {
  return (
    <div className={className}>
      <label className="flex items-center gap-1.5 text-[10px] font-bold tracking-[.18em] uppercase text-muted mb-2">
        {label}
        {required && <span className="text-accent-dark">*</span>}
      </label>
      {children}
      {error && <p className="text-[11px] text-red-700 mt-1.5">{error}</p>}
      {hint && !error && <p className="text-[10px] text-muted mt-1.5">{hint}</p>}
    </div>
  )
}

export const inputCls =
  'w-full border border-line bg-surface px-3 py-2.5 text-[13px] text-ink outline-none focus:border-accent transition-colors'

export const selectCls = inputCls + ' cursor-pointer'

export const textareaCls = inputCls + ' resize-y min-h-[80px]'