interface Props {
  kicker?: string
  title: string
  subtitle?: string
  action?: React.ReactNode
}

export function AdminPageHeader({ kicker, title, subtitle, action }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div>
        {kicker && (
          <div className="text-[10px] font-bold tracking-[.22em] uppercase text-accent-dark mb-2">
            — {kicker}
          </div>
        )}
        <h1 className="font-display font-normal text-[clamp(28px,3.5vw,44px)] leading-[1.05] tracking-[-.02em]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 text-[13px] text-muted max-w-[560px]">{subtitle}</p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}