import { MessagesShell } from '../../components/messaging/MessagesShell'

export function ClientMessages() {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 pb-4 flex flex-col" style={{ height: 'calc(100dvh - 200px)', minHeight: '500px' }}>
      <div className="shrink-0 mb-3">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-[#B08D57] mb-1">Mes échanges</div>
        <h1 className="font-display text-[22px] sm:text-[26px] text-ink">Messagerie</h1>
      </div>
      <div className="flex-1 min-h-0">
        <MessagesShell
          role="client"
          scopes={[
            { key: 'vendors', label: 'Vendeurs' },
            { key: 'admin', label: 'Administrateur' },
          ]}
          showResolved={false}
        />
      </div>
    </div>
  )
}

export default ClientMessages
