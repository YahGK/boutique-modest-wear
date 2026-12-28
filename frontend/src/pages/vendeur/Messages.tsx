import MessagesShell from '../../components/messaging/MessagesShell'

export function SellerMessages() {
  const scopes = [
    { key: 'client_vendor', label: 'Clients' },
    { key: 'vendor_admin', label: 'Administration' },
  ]
  return (
    <div className="h-full w-full min-h-0 overflow-hidden p-0 m-0 flex">
      <MessagesShell role="vendeur" scopes={scopes} showResolved />
    </div>
  )
}

export default SellerMessages
