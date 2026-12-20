import type { ReactNode } from 'react'

interface Props {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}

export function Modal({ open, title, onClose, children, footer }: Props) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] grid place-items-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#fffdfa] rounded-2xl w-full max-w-xl max-h-[90vh] overflow-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between p-6 border-b border-[#f0ebe5]">
          <h2 className="font-serif text-2xl text-[#2c2723]">{title}</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-[#ece6de] text-[#84796d] hover:bg-[#f7f4ef] text-xl"
          >
            ×
          </button>
        </div>
        <div className="p-6">{children}</div>
        {footer && (
          <div className="p-6 border-t border-[#f0ebe5] flex justify-end gap-2">{footer}</div>
        )}
      </div>
    </div>
  )
}