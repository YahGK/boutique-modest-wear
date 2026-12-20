import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import { ClientSidebar } from '../components/client/ClientSidebar'

export function ClientLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#F4FAF6] text-[#1B2B22]">
      <ClientSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-[240px]">
        <header className="h-14 lg:h-[64px] flex items-center justify-between border-b border-[#E3EFE8] px-4 lg:px-8 bg-[#FAFDFB]">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden w-9 h-9 rounded-lg border border-[#DCE8E0] bg-white grid place-items-center text-[#3C5547]"
            aria-label="Menu"
          >
            ☰
          </button>
          <span className="hidden lg:inline text-xs text-[#6B7F73]">
            Espace client · <span className="text-[#1B2B22] font-semibold">Mon compte</span>
          </span>
        </header>
        <main className="px-4 lg:px-8 py-6 max-w-[1400px]">
          <Outlet />
        </main>
      </div>
    </div>
  )
}