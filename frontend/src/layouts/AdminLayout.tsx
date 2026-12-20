import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import { AdminSidebar } from '../components/admin/AdminSidebar'
import { AdminHeader } from '../components/admin/AdminHeader'

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#f7f4ef] text-[#26221f]">
      <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-[268px]">
        <AdminHeader onMenuToggle={() => setSidebarOpen(true)} />
        <main className="px-5 lg:px-10 pb-10 pt-6 max-w-[1800px]">
          <Outlet />
        </main>
      </div>
    </div>
  )
}