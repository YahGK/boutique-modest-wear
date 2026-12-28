import { Outlet, useLocation } from 'react-router-dom'
import { useState } from 'react'
import { SellerSidebar } from '../components/vendeur/SellerSidebar'
import { SellerHeader } from '../components/vendeur/SellerHeader'

export function SellerLayout() {
  const { pathname } = useLocation()
  const isMessages = pathname.endsWith('/messages')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className={`${isMessages ? 'h-screen overflow-hidden' : 'min-h-screen'} bg-[#FAF9F5] text-[#1F2420] font-sans antialiased`}>
      <SellerSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className={`lg:pl-[264px] ${isMessages ? 'h-full flex flex-col min-h-0' : ''}`}>
        <SellerHeader onMenuToggle={() => setSidebarOpen(true)} />
        <main className={isMessages ? 'flex-1 min-h-0 p-0 overflow-hidden flex flex-col' : 'px-5 lg:px-10 pb-12 pt-2 max-w-[1600px]'}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
