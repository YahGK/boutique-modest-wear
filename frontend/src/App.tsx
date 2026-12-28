import { Routes, Route, Outlet , Navigate} from 'react-router-dom'
import { Announcement } from './components/layout/Announcement'
import { Header } from './components/layout/Header'
import { Footer } from './components/layout/Footer'
import { Home } from './pages/Home'
import { ProductDetailPage } from './pages/public/ProductDetail'
import { CartPage } from './pages/public/Cart'
import { FavoritesPage } from './pages/public/Favorites'
import { CheckoutDeliveryPage } from './pages/public/CheckoutDelivery'
import { CheckoutPaymentPage } from './pages/public/CheckoutPayment'
import { OrderVerificationPage } from './pages/public/OrderVerification'
import { OrderPaymentPage } from './pages/public/OrderPayment'
import { NotFound } from './pages/NotFound'
import { Login } from './pages/auth/Login'
import { Register } from './pages/auth/Register'
import { VerifyEmail } from './pages/auth/VerifyEmail'
import { Logout } from './pages/auth/Logout'
import { ForgotPassword } from './pages/auth/ForgotPassword'
import { ResetPassword } from './pages/auth/ResetPassword'
import { AdminLayout } from './layouts/AdminLayout'
import { RequireAdmin } from './components/admin/RequireAdmin'
import { AdminDashboard } from './pages/admin/Dashboard'
import { AdminUsers } from './pages/admin/Users'
import { ClientDossier } from './pages/admin/ClientDossier'
import { AdminSellers } from './pages/admin/Sellers'
import { AdminApplications } from './pages/admin/Applications'
import { AdminStores } from './pages/admin/Stores'
import { AdminProducts } from './pages/admin/Products'
import { AdminModeration } from './pages/admin/Moderation'
import { AdminOrders } from './pages/admin/Orders'
import { AdminPayments } from './pages/admin/Payments'
import { AdminPaymentArchives } from './pages/admin/PaymentArchives'
import { AdminPaymentMethods } from './pages/admin/PaymentMethods'
import { AdminCommissions } from './pages/admin/Commissions'
import { AdminSubscriptions } from './pages/admin/Subscriptions'
import { AdminPayouts } from './pages/admin/Payouts'
import { AdminShipments } from './pages/admin/Shipments'
import { AdminCarriers } from './pages/admin/Carriers'
import { AdminDisputes } from './pages/admin/Disputes'
import { AdminReviews } from './pages/admin/Reviews'
import { AdminPromotions } from './pages/admin/Promotions'
import { AdminMessages } from './pages/admin/Messages'
import { AdminInternalMessages } from './pages/admin/InternalMessages'
import { AdminSettings } from './pages/admin/Settings'
import { AdminPlaceholder } from './pages/admin/Placeholder'
import { AdminInvoices } from './pages/admin/Invoices'
import { SellerLayout } from './layouts/SellerLayout'
import { RequireSeller } from './components/vendeur/RequireSeller'
import { SellerDashboard } from './pages/vendeur/Dashboard'
import { SellerPlaceholder } from './pages/vendeur/Placeholder'
import { SellerProducts } from './pages/vendeur/Products'
import { SellerOrders } from './pages/vendeur/Orders'
import { SellerSubscription } from './pages/vendeur/Subscription'
import { SellerStore } from './pages/vendeur/Store'
import { SellerRevenues } from './pages/vendeur/Revenues'
import { SellerPayouts } from './pages/vendeur/Payouts'
import { SellerNotifications } from './pages/vendeur/Notifications'
import { SellerMessages } from './pages/vendeur/Messages'
import { ClientMessages } from './pages/client/Messages'
import { SellerSettings } from './pages/vendeur/Settings'
import { SellerInvoices } from './pages/vendeur/Invoices'
import { SellerCommissions } from './pages/vendeur/Commissions'
import { SellerPaymentMethods } from './pages/vendeur/PaymentMethods'
import { useAuthBootstrap } from './hooks/useAuthBootstrap'
import { RequireClient } from './components/client/RequireClient'
import { ClientBoutiqueLayout } from './layouts/ClientBoutiqueLayout'
import { ClientDashboard } from './pages/client/Dashboard'
import { ClientOrders } from './pages/client/Orders'
import { ClientOrderDetail } from './pages/client/OrderDetail'
import { ClientProfile } from './pages/client/Profile'
import { ClientAddresses } from './pages/client/Addresses'
import { ClientMeasurements } from './pages/client/Measurements'
import { ClientNotifications } from './pages/client/Notifications'
import { ClientDisputes } from './pages/client/Disputes'
import { ClientInvoices } from './pages/client/Invoices'
import { Contact } from './pages/public/Contact'
import { BecomeSeller } from './pages/public/BecomeSeller'
import { Stores } from './pages/public/Stores'
import { StoreDetail } from './pages/public/StoreDetail'
import { StoreContact } from './pages/public/StoreContact'
import { TopBoutiques } from './pages/public/TopBoutiques'
import { Shop } from './pages/public/Shop'

function PublicLayout() {
  return (
    <>
      <Announcement />
      <Header />
      <Outlet />
      <Footer />
    </>
  )
}

export default function App() {
  useAuthBootstrap()

  return (
    <Routes>
      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="utilisateurs" element={<AdminUsers />} />
        <Route path="utilisateurs/:id/historique" element={<ClientDossier />} />
        <Route path="vendeurs" element={<AdminSellers />} />
        <Route path="candidatures" element={<AdminApplications />} />
        <Route path="boutiques" element={<AdminStores />} />
        <Route path="produits" element={<AdminProducts />} />
        <Route path="moderation" element={<AdminModeration />} />
        <Route path="commandes" element={<AdminOrders />} />
        <Route path="paiements" element={<AdminPayments />} />
        <Route path="paiements/archives" element={<AdminPaymentArchives />} />
        <Route path="methodes-paiement" element={<AdminPaymentMethods />} />
        <Route path="commissions" element={<AdminCommissions />} />
        <Route path="abonnements" element={<AdminSubscriptions />} />
        <Route path="versements" element={<AdminPayouts />} />
        <Route path="livraisons" element={<AdminShipments />} />
        <Route path="transporteurs" element={<AdminCarriers />} />
        <Route path="litiges" element={<AdminDisputes />} />
        <Route path="avis" element={<AdminReviews />} />
        <Route path="promotions" element={<AdminPromotions />} />
        <Route path="contact-messages" element={<AdminMessages />} />
        <Route path="messages" element={<AdminInternalMessages />} />
        <Route path="parametres" element={<AdminSettings />} />
        <Route path="factures" element={<AdminInvoices />} />
        <Route path="shipping" element={<Navigate to="/admin/livraisons" replace />} />
        <Route path="*" element={<AdminPlaceholder title="Page introuvable" />} />
      </Route>

      <Route
        path="/vendeur"
        element={
          <RequireSeller>
            <SellerLayout />
          </RequireSeller>
        }
      >
        <Route index element={<SellerDashboard />} />
        <Route path="produits" element={<SellerProducts />} />
        <Route path="commandes" element={<SellerOrders />} />
        <Route path="boutique" element={<SellerStore />} />
        <Route path="revenus" element={<SellerRevenues />} />
        <Route path="commissions" element={<SellerCommissions />} />
        <Route path="methodes-paiement" element={<SellerPaymentMethods />} />
        <Route path="payouts" element={<SellerPayouts />} />
        <Route path="abonnement" element={<SellerSubscription />} />
        <Route path="factures" element={<SellerInvoices />} />
        <Route path="notifications" element={<SellerNotifications />} />
        <Route path="messages" element={<SellerMessages />} />
        <Route path="parametres" element={<SellerSettings />} />
        <Route path="*" element={<SellerPlaceholder title="Page introuvable" />} />
      </Route>

      <Route
        path="/compte"
        element={
          <RequireClient>
            <ClientBoutiqueLayout />
          </RequireClient>
        }
      >
        <Route index element={<ClientDashboard />} />
        <Route path="commandes" element={<ClientOrders />} />
        <Route path="commandes/:number" element={<ClientOrderDetail />} />
        <Route path="profil" element={<ClientProfile />} />
        <Route path="adresses" element={<ClientAddresses />} />
        <Route path="mesures" element={<ClientMeasurements />} />
        <Route path="notifications" element={<ClientNotifications />} />
        <Route path="litiges" element={<ClientDisputes />} />
        <Route path="factures" element={<ClientInvoices />} />
      
          <Route path="messages" element={<ClientMessages />} />
        </Route>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/boutique" element={<Shop />} />
        <Route path="/devenir-vendeur" element={<BecomeSeller />} />
        <Route path="/boutiques" element={<Stores />} />
        <Route path="/boutiques/top" element={<TopBoutiques />} />
        <Route path="/boutiques/:slug/contact" element={<StoreContact />} />
        <Route path="/boutiques/:slug" element={<StoreDetail />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/produit/:slug" element={<ProductDetailPage />} />
        <Route path="/messages" element={<Navigate to="/compte/messages" replace />} />
        <Route path="/panier" element={<CartPage />} />
        <Route path="/favoris" element={<FavoritesPage />} />
        <Route path="/checkout" element={<CheckoutDeliveryPage />} />
        <Route path="/checkout/paiement" element={<CheckoutPaymentPage />} />
        <Route path="/commande/:number/paiement" element={<OrderPaymentPage />} />
        <Route path="/commande/:number/verification" element={<OrderVerificationPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/logout" element={<Logout />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
