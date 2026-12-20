import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import { SellerSidebar } from '../components/vendeur/SellerSidebar'
import { SellerHeader } from '../components/vendeur/SellerHeader'

export function SellerLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#1F2420] font-sans antialiased">
      <SellerSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-[264px]">
        <SellerHeader onMenuToggle={() => setSidebarOpen(true)} />
        <main className="px-5 lg:px-10 pb-12 pt-2 max-w-[1600px]">
          <Outlet />
        </main>
      </div>
    </div>
  )
}