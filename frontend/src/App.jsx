import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { StoreLayout, Home, Shop, Product, Cart, Checkout } from './pages/store/Store'
import { ContentPage } from './pages/store/Account'
import Wholesale from './pages/store/Wholesale'
import WholesaleDashboard from './pages/store/WholesaleDashboard'
import AdminLogin from './pages/AdminLogin'
import ChangePassword from './pages/admin/ChangePassword'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import AdminLayout from './components/layout/AdminLayout'
import Spinner from './components/ui/Spinner'

const Dashboard = lazy(() => import('./pages/admin/Dashboard'))
const CategoriesManagement = lazy(() => import('./pages/admin/CategoriesManagement'))
const OrdersManagement = lazy(() => import('./pages/admin/OrdersManagement'))
const ProductsManagement = lazy(() => import('./pages/admin/ProductsManagement'))
const InventoryManagement = lazy(() => import('./pages/admin/InventoryManagement'))
const UsersManagement = lazy(() => import('./pages/admin/UsersManagement'))
const OffersManagement = lazy(() => import('./pages/admin/OffersManagement'))
const OfferFormPage = lazy(() => import('./pages/admin/OfferFormPage'))
const PaymentSettings = lazy(() => import('./pages/admin/PaymentSettings'))
const DeliveryPartnerTracking = lazy(() => import('./pages/admin/DeliveryPartnerTracking'))
const ProductCreatePage = lazy(() => import('./pages/admin/ProductCreatePage'))
const ProductEditPage = lazy(() => import('./pages/admin/ProductEditPage'))
const ReturnManagement = lazy(() => import('./pages/admin/ReturnManagement'))
const AdvertisementsManagement = lazy(() => import('./pages/admin/AdvertisementsManagement'))
const BillGenerator = lazy(() => import('./pages/admin/BillGenerator'))
const AnnouncementsManagement = lazy(() => import('./pages/admin/AnnouncementsManagement'))

function AdminRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="grid min-h-screen place-items-center"><Spinner /></div>
  if (user?.role !== "ADM") return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <AuthProvider><ToastProvider>
      <Suspense fallback={<div className="grid min-h-screen place-items-center"><Spinner /></div>}>
      <Routes>
        <Route path="/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="change-password" element={<ChangePassword />} />
        <Route path="categories" element={<CategoriesManagement />} />
        <Route path="orders" element={<OrdersManagement />} />
        <Route path="products" element={<ProductsManagement />} />
        <Route path="products/new" element={<ProductCreatePage />} />
        <Route path="products/:slug/edit" element={<ProductEditPage />} />
        <Route path="inventory" element={<InventoryManagement />} />
        <Route path="users" element={<UsersManagement />} />
        <Route path="offers" element={<OffersManagement />} />
        <Route path="offers/new" element={<OfferFormPage />} />
        <Route path="offers/:id/edit" element={<OfferFormPage />} />
        <Route path="payment-settings" element={<PaymentSettings />} />
        <Route path="delivery-partners" element={<DeliveryPartnerTracking />} />
        <Route path="returns" element={<ReturnManagement />} />
        <Route path="advertisements" element={<AdvertisementsManagement />} />
        <Route path="announcements" element={<AnnouncementsManagement />} />
        <Route path="bill-generator" element={<BillGenerator />} />
      </Route>
        <Route element={<StoreLayout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="shop/:slug" element={<Product />} />
          <Route path="wishlist" element={<Shop wishlist />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="account" element={<Navigate to="/cart" replace />} />
          <Route path="account/addresses" element={<Navigate to="/cart" replace />} />
          <Route path="orders" element={<Navigate to="/contact" replace />} />
          <Route path="orders/:id" element={<Navigate to="/contact" replace />} />
          <Route path="wholesale" element={<Wholesale />} />
          <Route path="wholesale/dashboard" element={<WholesaleDashboard />} />
          <Route path="recipes" element={<ContentPage page="recipes" />} />
          <Route path="our-story" element={<ContentPage page="story" />} />
          <Route path="contact" element={<ContentPage page="contact" />} />
          <Route path="terms" element={<ContentPage page="terms" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      </Suspense>
    </ToastProvider></AuthProvider>
  )
}
