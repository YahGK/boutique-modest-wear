import { useEffect, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  kicker?: string
  children: ReactNode
  footer?: ReactNode
  maxWidth?: string
}

export function AdminModal({
  open,
  onClose,
  title,
  kicker,
  children,
  footer,
  maxWidth = 'max-w-lg',
}: Props) {
  useEffect(() => {
    if (!open) return
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onEsc)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onEsc)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-ink/50 backdrop-blur-sm"
        style={{ animation: 'fadeIn 150ms ease-out' }}
        onClick={onClose}
      />
      <div
        className={`relative bg-paper border border-line shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] w-full ${maxWidth} max-h-[92vh] flex flex-col`}
        style={{ animation: 'scaleIn 200ms cubic-bezier(0.16, 1, 0.3, 1)' }}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-line">
          <div className="min-w-0">
            {kicker && (
              <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-1.5">
                — {kicker}
              </div>
            )}
            <h2 className="font-display font-normal text-[26px] leading-none tracking-[-.02em] text-ink truncate">
              {title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 w-9 h-9 flex items-center justify-center text-muted hover:text-ink hover:bg-surface-alt transition-colors"
            aria-label="Fermer"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          {children}
        </div>

        {footer && (
          <div className="flex justify-end gap-2 px-6 py-4 border-t border-line bg-surface-alt/50">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}