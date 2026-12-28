import { MessagesShell } from '../../components/messaging/MessagesShell'

export function SellerMessages() {
  return (
    <div className="p-4 sm:p-6 max-w-[1280px] mx-auto flex flex-col" style={{ height: 'calc(100dvh - 100px)', minHeight: '500px' }}>
      <div className="shrink-0 mb-3">
        <div className="text-[10px] font-bold tracking-[.22em] uppercase text-[#B08D57] mb-1">Espace vendeur</div>
        <h1 className="text-[22px] font-semibold text-[#1B2B22]">Messagerie</h1>
      </div>
      <div className="flex-1 min-h-0">
        <MessagesShell
          role="vendeur"
          scopes={[
            { key: 'clients', label: 'Clients' },
            { key: 'admin', label: 'Administrateur' },
          ]}
          showResolved={true}
        />
      </div>
    </div>
  )
}

export const Messages = SellerMessages
export default SellerMessages
