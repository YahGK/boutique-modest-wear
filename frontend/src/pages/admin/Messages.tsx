import MessagesShell from '../../components/messaging/MessagesShell'

export function AdminMessages() {
  const scopes = [
    { key: 'client_admin', label: 'Clients' },
    { key: 'vendor_admin', label: 'Vendeurs' },
  ]
  return (
    <div className="h-full w-full min-h-0 overflow-hidden p-0 m-0 flex">
      <MessagesShell role="admin" scopes={scopes} showResolved showContactLink />
    </div>
  )
}

export default AdminMessages
