import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, Banknote, Boxes, CalendarDays, CheckCircle2, Clock3, PackageCheck, RefreshCw, ShoppingBag, TrendingUp, Users } from 'lucide-react'
import { get } from '../../api/client'
import Spinner from '../../components/ui/Spinner'
import { formatPrice, formatDate } from '../../utils/formatters'

const STATUS_STYLES = {
  PENDING: 'bg-amber-50 text-amber-700 ring-amber-200', PAYMENT_UPLOADED: 'bg-sky-50 text-sky-700 ring-sky-200',
  PAYMENT_APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200', PAYMENT_REJECTED: 'bg-red-50 text-red-700 ring-red-200',
  PROCESSING: 'bg-blue-50 text-blue-700 ring-blue-200', SHIPPED: 'bg-violet-50 text-violet-700 ring-violet-200',
  DELIVERED: 'bg-green-50 text-green-700 ring-green-200', CANCELLED: 'bg-slate-100 text-slate-600 ring-slate-200',
}
const pipelineOrder = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED']

export default function Dashboard() {
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [codStats, setCodStats] = useState({ total: 0, pending: 0, collected: 0, amount: 0 })
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [preset, setPreset] = useState('all')

  function applyPreset(value) {
    setPreset(value)
    const now = new Date()
    const today = now.toISOString().split('T')[0]
    if (value === 'all') { setDateFrom(''); setDateTo('') }
    if (value === 'today') { setDateFrom(today); setDateTo(today) }
    if (value === 'week') { setDateFrom(new Date(now.getTime() - 604800000).toISOString().split('T')[0]); setDateTo(today) }
    if (value === 'month') { setDateFrom(new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]); setDateTo(today) }
    if (value === 'lastMonth') { setDateFrom(new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0]); setDateTo(new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0]) }
  }

  const fetchAnalytics = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const params = {}
      if (dateFrom) params.from = dateFrom
      if (dateTo) params.to = dateTo
      if (statusFilter) params.status = statusFilter
      const [analyticsRes, paymentsRes] = await Promise.all([get('/orders/analytics/', params), get('/payments/')])
      if (analyticsRes.ok) setAnalytics(analyticsRes.data || {})
      else setError('Analytics could not be loaded. Please try again.')
      if (paymentsRes.ok) {
        const payments = Array.isArray(paymentsRes.data) ? paymentsRes.data : paymentsRes.data?.results || []
        const cod = payments.filter(item => item.chosen_method === 'cod')
        setCodStats({
          total: cod.length, pending: cod.filter(item => item.current_status === 'COD').length,
          collected: cod.filter(item => item.current_status === 'COLLECTED').length,
          amount: cod.filter(item => item.current_status === 'COLLECTED').reduce((sum, item) => sum + Number(item.amount_paid || item.amount || 0), 0),
        })
      }
    } catch { setError('We could not connect to the operations service.') }
    finally { setLoading(false) }
  }, [dateFrom, dateTo, statusFilter])

  useEffect(() => { fetchAnalytics() }, [fetchAnalytics])

  if (loading && !analytics) return <div className="grid min-h-[60vh] place-items-center"><div className="text-center"><Spinner /><p className="mt-3 text-sm text-slate-500">Loading marketplace activity…</p></div></div>

  const summary = analytics?.summary || {}
  const products = analytics?.products || {}
  const users = analytics?.users || {}
  const breakdown = Array.isArray(analytics?.status_breakdown) ? analytics.status_breakdown : []
  const chartData = (Array.isArray(analytics?.monthly_revenue) ? analytics.monthly_revenue : []).map(item => ({
    name: item.month || item.label || item.date || '', revenue: Number(item.revenue || item.total_revenue || item.amount || 0),
  }))
  const topProducts = Array.isArray(analytics?.top_products) ? analytics.top_products : []
  const recentOrders = Array.isArray(analytics?.recent_orders) ? analytics.recent_orders : []
  const statusCount = status => Number(breakdown.find(item => (item.status || item.current_status) === status)?.count || 0)
  const totalPipeline = Math.max(1, pipelineOrder.reduce((sum, status) => sum + statusCount(status), 0))

  const metrics = [
    { label: 'Gross revenue', value: formatPrice(Number(summary.total_revenue || 0)), note: 'Selected period', icon: TrendingUp, tone: 'emerald' },
    { label: 'Total orders', value: Number(summary.total_orders || 0).toLocaleString(), note: `${statusCount('PENDING')} need attention`, icon: ShoppingBag, tone: 'amber' },
    { label: 'Average order', value: formatPrice(Number(summary.average_order_value || summary.avg_order_value || 0)), note: 'Across completed checkouts', icon: Banknote, tone: 'sky' },
    { label: 'Active products', value: Number(products.total_products || products.total || 0).toLocaleString(), note: `${Number(products.low_stock || 0)} low stock`, icon: Boxes, tone: 'violet' },
    { label: 'Customers', value: Number(users.total_users || users.total || 0).toLocaleString(), note: 'Registered accounts', icon: Users, tone: 'slate' },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <section className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-5 md:flex-row md:items-end">
        <div><div className="mb-2 flex items-center gap-2 text-xs font-semibold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Live operations overview</div><h2 className="font-display text-3xl font-semibold tracking-tight text-[#102019]">Good to see you, Admin.</h2><p className="mt-1 text-sm text-slate-500">Here is what needs your attention across Desora Spices.</p></div>
        <div className="flex gap-2"><Link to="/admin/orders" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#102019] px-4 text-sm font-semibold text-white hover:bg-emerald-900">Review orders <ArrowRight size={15} /></Link><button onClick={fetchAnalytics} disabled={loading} className="grid h-10 w-10 place-items-center rounded-lg border border-stone-200 bg-white text-slate-600 hover:text-emerald-700 disabled:opacity-50" aria-label="Refresh dashboard"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button></div>
      </section>

      {error && <div className="flex items-center justify-between border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{error}</span><button onClick={fetchAnalytics} className="font-semibold underline">Retry</button></div>}

      <section className="flex flex-wrap items-end gap-3 border border-stone-200 bg-white p-3 shadow-sm">
        <Filter label="Period"><select value={preset} onChange={e => applyPreset(e.target.value)} className="admin-field"><option value="all">All time</option><option value="today">Today</option><option value="week">Past 7 days</option><option value="month">This month</option><option value="lastMonth">Last month</option></select></Filter>
        <Filter label="From"><input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPreset('custom') }} className="admin-field" /></Filter>
        <Filter label="To"><input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPreset('custom') }} className="admin-field" /></Filter>
        <Filter label="Order status"><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="admin-field"><option value="">All statuses</option>{Object.keys(STATUS_STYLES).map(status => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select></Filter>
        <span className="ml-auto hidden items-center gap-2 pb-2 text-xs text-slate-400 xl:flex"><CalendarDays size={14} />Filters update automatically</span>
      </section>

      <section className="grid gap-px overflow-hidden border border-stone-200 bg-stone-200 shadow-sm sm:grid-cols-2 xl:grid-cols-5">
        {metrics.map(({ label, value, note, icon: Icon, tone }) => <div key={label} className="bg-white p-4"><div className="flex items-start justify-between"><p className="text-xs font-medium text-slate-500">{label}</p><Icon size={17} className={`text-${tone}-600`} /></div><p className="mt-3 font-display text-2xl font-semibold tabular-nums text-slate-900">{value}</p><p className="mt-1 text-[11px] text-slate-400">{note}</p></div>)}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.45fr_.75fr]">
        <Panel title="Revenue trend" subtitle="Revenue performance for the selected period">
          <div className="h-64 pt-4">{chartData.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ left: -18, right: 8 }}><defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#16845b" stopOpacity={0.3}/><stop offset="100%" stopColor="#16845b" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#e7e5e4" vertical={false} /><XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#78716c' }} /><YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#78716c' }} /><Tooltip formatter={value => formatPrice(value)} contentStyle={{ borderRadius: 8, borderColor: '#e7e5e4', fontSize: 12 }} /><Area type="monotone" dataKey="revenue" stroke="#16845b" strokeWidth={2.5} fill="url(#revenueFill)" /></AreaChart></ResponsiveContainer> : <Empty icon={TrendingUp} text="Revenue data will appear as orders are completed." />}</div>
        </Panel>
        <Panel title="Cash on delivery" subtitle="Collection health">
          <div className="grid grid-cols-2 gap-px bg-stone-200"><CodStat label="COD orders" value={codStats.total} icon={PackageCheck} /><CodStat label="Pending" value={codStats.pending} icon={Clock3} /><CodStat label="Collected" value={codStats.collected} icon={CheckCircle2} /><CodStat label="Collected value" value={formatPrice(codStats.amount)} icon={Banknote} /></div>
        </Panel>
      </section>

      <Panel title="Order pipeline" subtitle="Current fulfillment flow">
        <div className="grid gap-4 py-2 md:grid-cols-4">{pipelineOrder.map((status, index) => { const count = statusCount(status); return <div key={status} className="relative"><div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold text-slate-700">{status[0] + status.slice(1).toLowerCase()}</span><span className="font-display text-xl font-semibold tabular-nums">{count}</span></div><div className="h-2 overflow-hidden bg-stone-100"><div className="h-full bg-emerald-600" style={{ width: `${Math.max(count ? 6 : 0, count / totalPipeline * 100)}%` }} /></div>{index < 3 && <ArrowRight size={15} className="absolute -right-2.5 top-8 hidden text-stone-300 md:block" />}</div> })}</div>
      </Panel>

      <section className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
        <Panel title="Top products" subtitle="Strongest sales contributors" action={<Link to="/admin/products" className="text-xs font-semibold text-emerald-700">Manage products</Link>}>
          {topProducts.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-stone-200 text-left text-[11px] text-slate-400"><th className="py-3 font-medium">Product</th><th className="py-3 text-right font-medium">Sold</th><th className="py-3 text-right font-medium">Revenue</th></tr></thead><tbody>{topProducts.slice(0, 6).map((product, i) => <tr key={product.product_id || i} className="border-b border-stone-100 last:border-0"><td className="py-3"><span className="mr-3 text-xs text-slate-300">{String(i + 1).padStart(2, '0')}</span><Link to={product.product_slug ? `/admin/products/${product.product_slug}/edit` : '/admin/products'} className="font-medium hover:text-emerald-700">{product.product_name || 'Product'}</Link></td><td className="py-3 text-right tabular-nums">{product.total_qty || 0}</td><td className="py-3 text-right font-semibold tabular-nums">{formatPrice(Number(product.total_revenue || 0))}</td></tr>)}</tbody></table></div> : <Empty icon={Boxes} text="No product sales in this period." />}
        </Panel>
        <Panel title="Recent orders" subtitle="Latest marketplace transactions" action={<Link to="/admin/orders" className="text-xs font-semibold text-emerald-700">View all orders</Link>}>
          {recentOrders.length ? <div className="divide-y divide-stone-100">{recentOrders.slice(0, 6).map(order => <Link key={order.id} to="/admin/orders" className="grid grid-cols-[1fr_auto] items-center gap-3 py-3 hover:bg-stone-50"><div className="min-w-0"><p className="truncate text-sm font-semibold">#{order.order_number || order.id} <span className="ml-2 font-normal text-slate-400">{order.user_email}</span></p><p className="mt-1 text-[11px] text-slate-400">{order.created_at ? formatDate(order.created_at) : '—'}</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums">{formatPrice(Number(order.total_amount || 0))}</p><Status status={order.current_status} /></div></Link>)}</div> : <Empty icon={ShoppingBag} text="No orders found for this period." />}
        </Panel>
      </section>
    </motion.div>
  )
}

function Filter({ label, children }) { return <label className="min-w-[145px] flex-1 xl:flex-none"><span className="mb-1.5 block text-[11px] font-medium text-slate-500">{label}</span>{children}</label> }
function Panel({ title, subtitle, action, children }) { return <section className="border border-stone-200 bg-white p-5 shadow-sm"><header className="mb-3 flex items-start justify-between gap-3"><div><h3 className="font-display text-lg font-semibold text-[#102019]">{title}</h3><p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p></div>{action}</header>{children}</section> }
function CodStat({ label, value, icon: Icon }) { return <div className="bg-white p-4"><Icon size={16} className="mb-3 text-emerald-700" /><p className="font-display text-xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-[11px] text-slate-400">{label}</p></div> }
function Empty({ icon: Icon, text }) { return <div className="grid min-h-36 place-items-center text-center"><div><Icon size={24} className="mx-auto mb-2 text-stone-300" /><p className="text-sm text-slate-400">{text}</p></div></div> }
function Status({ status = 'PENDING' }) { return <span className={`mt-1 inline-flex rounded px-1.5 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${STATUS_STYLES[status] || STATUS_STYLES.PENDING}`}>{status.replaceAll('_', ' ')}</span> }
