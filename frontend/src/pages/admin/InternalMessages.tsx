import { MessagesShell } from '../../components/messaging/MessagesShell'

export function AdminInternalMessages() {
  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-4 pb-4 flex flex-col" style={{ height: 'calc(100dvh - 100px)', minHeight: '500px' }}>
      <div className="shrink-0 mb-3">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-[#B08D57] mb-1">Administration</div>
        <h1 className="font-display text-[22px] sm:text-[26px] text-ink">Messagerie interne</h1>
      </div>
      <div className="flex-1 min-h-0">
        <MessagesShell
          role="admin"
          scopes={[
            { key: 'clients', label: 'Clients' },
            { key: 'vendors', label: 'Vendeurs' },
          ]}
          showResolved={true}
          showContactLink={true}
        />
      </div>
    </div>
  )
}

export default AdminInternalMessages
