import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, ShoppingBag, Package, Boxes, Tags, Megaphone, RotateCcw,
  Users, Truck, CreditCard, FolderTree, Search, Bell, Menu, X, LogOut,
  ChevronRight, Command, ReceiptText, KeyRound,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

const groups = [
  { label: 'Overview', links: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard }] },
  { label: 'Commerce', links: [
    { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
    { to: '/admin/bill-generator', label: 'Bill Generator', icon: ReceiptText },
    { to: '/admin/products', label: 'Products', icon: Package },
    { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
    { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  ] },
  { label: 'Growth', links: [
    { to: '/admin/offers', label: 'Offers', icon: Tags },
    { to: '/admin/advertisements', label: 'Advertisements', icon: Megaphone },
    { to: '/admin/announcements', label: 'Announcements', icon: Bell },
  ] },
  { label: 'Operations', links: [
    { to: '/admin/returns', label: 'Returns', icon: RotateCcw },
    { to: '/admin/delivery-partners', label: 'Delivery partners', icon: Truck },
  ] },
  { label: 'System', links: [
    { to: '/admin/change-password', label: 'Change password', icon: KeyRound },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/payment-settings', label: 'Payment settings', icon: CreditCard },
  ] },
]

const allLinks = groups.flatMap(group => group.links)

export default function AdminLayout() {
  const { user: currentUser, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [search, setSearch] = useState('')

  useEffect(() => setDrawerOpen(false), [location.pathname])
  useEffect(() => {
    if (!drawerOpen) return
    const close = event => event.key === 'Escape' && setDrawerOpen(false)
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [drawerOpen])

  const current = useMemo(() => {
    return [...allLinks].sort((a, b) => b.to.length - a.to.length)
      .find(link => link.to === '/admin' ? location.pathname === '/admin' : location.pathname.startsWith(link.to))
      || allLinks[0]
  }, [location.pathname])

  const results = search.trim()
    ? allLinks.filter(link => link.label.toLowerCase().includes(search.toLowerCase()))
    : []

  if (!currentUser || currentUser.role !== 'ADM') return <Navigate to="/" replace />

  const initials = (currentUser.profile?.full_name || currentUser.email || 'Admin')
    .split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()

  const sidebar = (
    <aside className="flex h-full w-[268px] flex-col bg-[#102019] text-white">
      <div className="flex h-[72px] items-center justify-between border-b border-white/8 px-5">
        <NavLink to="/admin" className="flex min-w-0 items-center gap-3">
          <img className="h-10 w-10 shrink-0 rounded-full" src="/icons/desora.jpg" alt="" />
          <span className="min-w-0">
            <strong className="block truncate text-sm font-semibold tracking-tight">Desora Spices</strong>
            <span className="block text-[11px] text-emerald-200/60">Operations console</span>
          </span>
        </NavLink>
        <button onClick={() => setDrawerOpen(false)} className="rounded-lg p-2 text-white/60 hover:bg-white/8 hover:text-white lg:hidden" aria-label="Close navigation"><X size={18} /></button>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
        {groups.map(group => (
          <div key={group.label} className="mb-4">
            <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[.16em] text-white/35">{group.label}</p>
            <div className="space-y-0.5">
              {group.links.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                    isActive ? 'bg-white text-[#102019] shadow-sm' : 'text-white/66 hover:bg-white/7 hover:text-white'
                  }`
                }>
                  {({ isActive }) => <><Icon size={17} strokeWidth={isActive ? 2.3 : 1.8} className={isActive ? 'text-emerald-700' : 'text-white/45 group-hover:text-emerald-300'} /><span>{label}</span>{isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#D5A63E]" />}</>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/8 p-3">
        <a className="mb-2 block rounded-lg px-3 py-2 text-xs text-white/70 hover:bg-white/10" href="/django-admin/">Retail partners, batches and delivery PINs</a>
        <div className="mb-2 flex items-center gap-3 rounded-lg px-2 py-2">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-800 text-xs font-bold text-emerald-100">{initials}</span>
          <span className="min-w-0 flex-1"><strong className="block truncate text-xs font-semibold">{currentUser.profile?.full_name || 'Administrator'}</strong><span className="block truncate text-[10px] text-white/40">{currentUser.email}</span></span>
        </div>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-white/55 transition hover:bg-red-500/10 hover:text-red-200"><LogOut size={16} />Sign out</button>
      </div>
    </aside>
  )

  return (
    <div className="admin-shell min-h-screen bg-[#F6F5F0] font-sans text-slate-900">
      <div className="fixed inset-y-0 left-0 z-40 hidden lg:block">{sidebar}</div>
      {drawerOpen && <div className="fixed inset-0 z-50 lg:hidden"><button className="absolute inset-0 bg-[#07110d]/65 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} aria-label="Close navigation overlay" /><div className="relative h-full w-[268px] shadow-2xl">{sidebar}</div></div>}

      <div className="min-h-screen lg:pl-[268px]">
        <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-[#F6F5F0]/95 backdrop-blur-md">
          <div className="flex h-[72px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button onClick={() => setDrawerOpen(true)} className="rounded-lg border border-stone-200 bg-white p-2 text-slate-700 lg:hidden" aria-label="Open navigation"><Menu size={19} /></button>
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-[11px] text-slate-400"><span>Admin</span><ChevronRight size={12} /><span className="truncate text-slate-600">{current.label}</span></div>
              <h1 className="truncate font-display text-xl font-semibold leading-tight text-[#102019]">{current.label}</h1>
            </div>
            <div className="relative ml-auto hidden w-full max-w-sm md:block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => {
                if (e.key === 'Enter' && results[0]) { navigate(results[0].to); setSearch('') }
              }} className="h-10 w-full rounded-lg border border-stone-200 bg-white pl-9 pr-12 text-sm outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10" placeholder="Find a workspace…" aria-label="Search admin navigation" />
              <span className="absolute right-3 top-1/2 hidden -translate-y-1/2 items-center gap-1 text-[10px] text-slate-400 xl:flex"><Command size={11} /> K</span>
              {results.length > 0 && <div className="absolute left-0 right-0 top-12 overflow-hidden rounded-lg border border-stone-200 bg-white py-1 shadow-xl">{results.map(result => <button key={result.to} onClick={() => { navigate(result.to); setSearch('') }} className="flex w-full items-center px-3 py-2 text-left text-sm hover:bg-stone-50">{result.label}<ChevronRight size={14} className="ml-auto text-slate-400" /></button>)}</div>}
            </div>
            <div className="hidden items-center gap-2 border-l border-stone-200 pl-3 sm:flex"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#102019] text-xs font-bold text-white">{initials}</span><span className="hidden xl:block"><strong className="block max-w-32 truncate text-xs">{currentUser.profile?.full_name || 'Administrator'}</strong><span className="text-[10px] text-slate-500">Administrator</span></span></div>
          </div>
        </header>
        <main className="px-4 py-5 sm:px-6 lg:px-8 lg:py-7"><div className="mx-auto max-w-[1500px]"><Outlet /></div></main>
      </div>
    </div>
  )
}
