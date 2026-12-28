import MessagesShell from '../../components/messaging/MessagesShell'

export function ClientMessages() {
  const scopes = [
    { key: 'client_vendor', label: 'Vendeurs' },
    { key: 'client_admin', label: 'Administration' },
  ]
  return (
    <div className="h-full w-full min-h-0 overflow-hidden p-0 m-0 flex">
      <MessagesShell role="client" scopes={scopes} />
    </div>
  )
}

export default ClientMessages
