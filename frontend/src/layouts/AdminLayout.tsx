import { Outlet , useLocation} from 'react-router-dom'
import { AdminSidebar } from '../components/admin/AdminSidebar'
import { AdminHeader } from '../components/admin/AdminHeader'

export function AdminLayout() {
  const { pathname } = useLocation()
  const isMessagesRoute = pathname.endsWith('/messages')
  return (
    <div className={isMessagesRoute ? "h-screen overflow-hidden flex" : "min-h-screen flex"} style={{ backgroundColor: 'var(--ivory)' }}>
      <AdminSidebar />
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        <AdminHeader />
        <main className={isMessagesRoute ? "flex-1 p-0 overflow-hidden flex flex-col min-h-0" : "flex-1 p-6 lg:p-8"}>
          <div className={isMessagesRoute ? "w-full h-full flex-1 min-h-0 flex" : "max-w-[1400px] mx-auto"}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}