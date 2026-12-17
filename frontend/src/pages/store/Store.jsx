import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useOutletContext, useParams, useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight, Heart, Pause, Play, Sparkles, House, Grid2X2, Menu, PackageCheck, Search, ShoppingBag, Store, Truck, MessageCircle, X } from 'lucide-react'
import { extractList, get, post } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import SpiceStories from './SpiceStories'
import FlavourShelf from './FlavourShelf'
import HomeFeatures from './HomeFeatures'
import WhatsAppOrder from './WhatsAppOrder'
import staticCatalog from '../../data/staticCatalog'
import './store.css'

const collection = [
  ['Chilli Powder', 'Everyday Spices', 'Bold colour and a bright, warming kick.'],
  ['Turmeric Powder', 'Everyday Spices', 'Golden colour for everyday cooking.'],
  ['Coriander Powder', 'Everyday Spices', 'Earthy, citrusy aroma.'],
  ['Garam Masala', 'Traditional Masalas', 'A warming blend of aromatic spices.'],
  ['Chicken Kabab Masala', 'Chicken Masalas', 'A fragrant blend for kebabs and marinades.'],
  ['Fish Fry Masala', 'Fish Masalas', 'A punchy blend for pan-fried fish.'],
].map(([name, category_name, description], index) => ({
  name, category_name, description, index,
  slug: (name === 'Chicken Kabab Masala' ? 'chicken-kabab-powder' : name === 'Fish Fry Masala' ? 'fish-fry-masala-powder' : name.toLowerCase().replaceAll(' ', '-')),
}))
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value)
const nav = [['Home', '/'], ['Shop', '/shop'], ['Wholesale', '/wholesale'], ['Recipes', '/recipes'], ['Our Story', '/our-story'], ['Contact', '/contact']]
const unitPrice = (product, variant) => {
  const price = variant ? variant.wholesale_price ?? variant.price : product.wholesale_price ?? product.base_price
  return Math.max(0, Number(price) - Number(product.offer_info?.savings_per_unit || 0))
}
const wholesaleMinimum = (product, variant) => (variant || product).wholesale_price != null ? (variant || product).wholesale_minimum || 1 : 1
const activeVariants = product => product.variants?.filter(variant => variant.is_active) || []
function availablePack(product) {
  return activeVariants(product).find(pack => pack.stock >= wholesaleMinimum(product, pack))
}
function startingPrice(product) {
  const packs = activeVariants(product)
  const available = packs.filter(pack => pack.stock >= wholesaleMinimum(product, pack))
  const priced = available.length ? available : packs
  return priced.length ? Math.min(...priced.map(pack => unitPrice(product,pack))) : unitPrice(product)
}
function hasStock(product) {
  return activeVariants(product).length ? Boolean(availablePack(product)) : product.stock >= wholesaleMinimum(product)
}

function stored(key) {
  try { return JSON.parse(localStorage.getItem(key)) || [] } catch { return [] }
}

function Pack({ product }) {
  const index = collection.findIndex(item => item.slug === product.slug)
  if (product.image_url) return <img className="pack-photo" src={product.image_url} alt={product.name} />
  if (index < 0) return <div className="pack-placeholder"><PackageCheck size={44} /></div>
  return <div role="img" aria-label={product.name + ' packaging'} className="pack-art"
    style={{ backgroundPosition: ['5.97%', '47.15%', '88.33%'][index % 3] + ' ' + (index < 3 ? '0%' : '100%') }} />
}

function LogoReveal() {
  const reducedMotion = useReducedMotion()
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (reducedMotion) return
    try {
      if (sessionStorage.getItem('desora-logo-seen')) return
      sessionStorage.setItem('desora-logo-seen', '1')
    } catch {
      return
    }
    setVisible(true)
    const timer = window.setTimeout(() => setVisible(false), 1600)
    return () => window.clearTimeout(timer)
  }, [reducedMotion])

  if (!visible || reducedMotion) return null
  return <div className="store-logo-reveal" aria-hidden="true" onAnimationEnd={event => {
    if (event.target === event.currentTarget) setVisible(false)
  }}>
    <div className="store-logo-reveal__mark">
      <img src="/icons/desora.jpg" alt="" width="128" height="128" />
    </div>
  </div>
}

export function StoreLayout() {
  const { pathname } = useLocation()
  const storefront = useRef(null)
  const [flyingPack, setFlyingPack] = useState(null)
  const reducedMotion = useReducedMotion()
  const [products, setProducts] = useState([])
  const [catalogState, setCatalogState] = useState('loading')
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('section-arrived')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.08 })
    const sections = storefront.current?.querySelectorAll('main .store-section') || []
    sections.forEach(section => observer.observe(section))
    return () => { observer.disconnect(); sections.forEach(section => section.classList.remove('section-arrived')) }
  }, [pathname, catalogState])
  const [cart, setCart] = useState(() => stored('desora-cart'))
  const [saved, setSaved] = useState(() => stored('desora-wishlist'))
  const [recent, setRecent] = useState(() => { const items = stored('desora-recent'); return Array.isArray(items) ? items.filter(item => typeof item === 'string').slice(0,6) : [] })
  useEffect(() => { try { localStorage.setItem('desora-recent',JSON.stringify(recent)) } catch {} }, [recent])
  function recordViewed(slug) { setRecent(current => current[0] === slug ? current : [slug,...current.filter(item => item !== slug)].slice(0,6)) }
  const [drawer, setDrawer] = useState(false)
  const [menu, setMenu] = useState(false)
  const { user } = useAuth()
  useEffect(() => {
    let active = true
    const staticMode = import.meta.env.VITE_STOREFRONT_MODE === 'static'
    const otherSpices = staticCatalog.filter(product => product.slug !== 'chilli-powder')
    if (staticMode) setProducts(otherSpices)
    get(staticMode ? '/catalog/products/storefront/' : '/catalog/products/', { all: 1 }).then(result => {
      if (!active) return
      const products = result.ok ? extractList(result.data) : []
      const visible = staticMode ? [...products, ...otherSpices] : products
      setProducts(user?.role === 'ADM' ? visible.map(({ wholesale_price, variants, ...product }) => ({
        ...product, variants: variants?.map(({ wholesale_price, ...variant }) => variant),
      })) : visible)
      setCatalogState(result.ok ? 'ready' : 'error')
    }).catch(() => active && setCatalogState('error'))
    return () => { active = false }
  }, [user])
  useEffect(() => { localStorage.setItem('desora-cart', JSON.stringify(cart)) }, [cart])
  useEffect(() => { localStorage.setItem('desora-wishlist', JSON.stringify(saved)) }, [saved])
  useEffect(() => {
    if (!drawer) return
    const close = event => { if (event.key === 'Escape') setDrawer(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [drawer])
  const catalog = products.filter(product => product.is_active && product.is_available)
  const lines = cart.flatMap(line => {
    const legacy = staticCatalog.find(item => item.id === line.product)
    const product = catalog.find(item => item.id === line.product || item.slug === legacy?.slug)
    if (!product) return []
    const legacyPack = legacy?.variants.find(item => item.id === line.variant)
    const variant = activeVariants(product).find(item => item.id === line.variant || item.name === legacyPack?.name)
    const quantity = Math.min(line.quantity, variant?.stock ?? product.stock)
    return quantity > 0 && (!line.variant || variant)
      ? [{ ...line, quantity, product: product.id, variant: variant?.id, item: product, option: variant }] : []
  })
  const total = lines.reduce((sum, line) => sum + Number(unitPrice(line.item, line.option)) * line.quantity, 0)
  function add(product, variant, quantity = 1, openCart = true, source = null) {
    const key = variant?.id || product.id
    const minimum = wholesaleMinimum(product, variant)
    if ((variant?.stock ?? product.stock) < minimum) return
    setCart(current => {
      const existing = current.find(line => line.key === key || lines.some(resolved =>
        resolved.key === line.key && resolved.product === product.id && resolved.variant === variant?.id))
      const next = Math.min(variant?.stock ?? product.stock, existing ? existing.quantity + quantity : Math.max(quantity, minimum))
      if (!next) return current
      const line = { key, product: product.id, variant: variant?.id, quantity: next }
      return existing ? current.map(item => item.key === existing.key ? line : item) : [...current, line]
    })
    if (source && !reducedMotion) {
      const origin = source.closest('.spice-card, .product-detail')?.querySelector('.pack-art, .pack-photo')?.getBoundingClientRect()
      const targets = [...(storefront.current?.querySelectorAll('.bag, .store-bottom a[href="/cart"]') || [])]
      const destination = targets.map(node => node.getBoundingClientRect()).find(rect => rect.width > 0 && rect.top >= 0 && rect.bottom <= window.innerHeight)
      if (origin && destination) setFlyingPack({ product, id:Date.now(), x:origin.left + origin.width/2 - 25, y:origin.top + origin.height/2 - 30, toX:destination.left + destination.width/2 - 25, toY:destination.top + destination.height/2 - 30 })
    }
    if (openCart) setDrawer(true)
  }
  function change(key, quantity) {
    const line = lines.find(item => item.key === key)
    const minimum = line ? wholesaleMinimum(line.item, line.option) : 1
    const limit = line?.option?.stock ?? line?.item.stock ?? 0
    setCart(current => current.flatMap(item => item.key !== key ? [item] :
      quantity >= minimum && limit >= minimum ? [{ ...item, quantity: Math.min(limit, quantity) }] : []))
  }
  function toggleSaved(slug) { setSaved(list => list.includes(slug) ? list.filter(item => item !== slug) : [...list, slug]) }
  const context = { catalog, catalogState, lines, total, add, change, saved, toggleSaved, recent, recordViewed, clearCart: () => setCart([]) }
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  return <div className="desora-store" ref={storefront}>
    <LogoReveal />
    <div className="store-notice">Indian spices for home and business <Link to="/wholesale">Become a retail partner <ArrowRight size={13} /></Link></div>
    <header className="store-header">
      <button className="mobile-menu icon-button" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}><Menu /></button>
      <Link to="/" className="store-brand"><img src="/icons/desora.jpg" alt="" /><span>Desora <small>SPICES</small></span></Link>
      <nav className={menu ? 'is-open' : ''} aria-label="Store navigation">{nav.map(([label, path]) => <Link onClick={() => setMenu(false)} key={path} to={path}>{label}</Link>)}</nav>
      <div className="store-actions">
        <Link className="icon-button" to="/shop?search=1" aria-label="Search"><Search /></Link>
        <Link className="icon-button desktop-action" to="/wishlist" aria-label="Wishlist"><Heart /></Link>
        <button className="icon-button bag" onClick={() => setDrawer(true)} aria-label={`Cart, ${count} items`}><ShoppingBag />{count > 0 && <sup>{count}</sup>}</button>
      </div>
    </header>
    <main><Outlet context={context} /></main>
    {flyingPack && <motion.div key={flyingPack.id} className="flying-spice" aria-hidden="true" initial={{x:flyingPack.x,y:flyingPack.y,scale:1,opacity:1}} animate={{x:flyingPack.toX,y:flyingPack.toY,scale:.3,opacity:0}} transition={{duration:.7,ease:'easeInOut'}} onAnimationComplete={() => setFlyingPack(null)}><Pack product={flyingPack.product} /></motion.div>}
    <footer className="store-footer">
      <div className="footer-main">
        <div className="footer-brand"><Link to="/" className="footer-wordmark"><img src="/icons/desora.jpg" alt="" /><strong>Desora Spices</strong></Link><p className="footer-tagline">Real spices. Real flavours.</p><p>For everyday meals, memorable gatherings and the businesses that bring them together.</p><a className="footer-whatsapp" href="https://wa.me/919986835474" target="_blank" rel="noopener noreferrer">Chat on WhatsApp <ArrowRight size={16} /></a><a className="footer-phone" href="tel:+919986835474">+91 99868 35474</a></div>
        <nav aria-label="Footer shopping"><h2>Find your flavour</h2><Link to="/shop">All spices</Link><Link to="/shop?category=Everyday%20Spices">Everyday spices</Link><Link to="/shop?category=Traditional%20Masalas">Traditional masalas</Link><Link to="/shop?category=Chicken%20Masalas">Chicken masalas</Link><Link to="/shop?category=Fish%20Masalas">Fish masalas</Link><Link to="/recipes">Recipes</Link></nav>
        <nav aria-label="Footer business"><h2>For your business</h2><Link to="/wholesale">Become a retail partner</Link><Link to="/wholesale">Bulk orders & quotations</Link><a href="https://wa.me/919986835474" target="_blank" rel="noopener noreferrer">Speak to Desora</a></nav>
        <nav aria-label="Footer support"><h2>Here to help</h2><Link to="/cart">Your cart</Link><a href="https://wa.me/919986835474" target="_blank" rel="noopener noreferrer">Order support on WhatsApp</a><Link to="/wishlist">Wishlist</Link><Link to="/our-story">Our story</Link><Link to="/contact">Contact us</Link></nav>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} Desora Spices</span><div><Link to="/terms">Terms of service</Link><Link to="/admin">Admin</Link><a href="#root">Back to top ↑</a></div></div>
    </footer>
    <nav className="store-bottom" aria-label="Mobile shopping">
      <NavLink to="/" end><House size={21} aria-hidden="true" /><span>Home</span></NavLink>
      <NavLink to="/shop"><Grid2X2 size={21} aria-hidden="true" /><span>Shop</span></NavLink>
      <NavLink to="/wholesale"><Store size={21} aria-hidden="true" /><span>Wholesale</span></NavLink>
      <NavLink to="/cart" aria-label={'Cart, ' + count + ' items'}><span className="bottom-cart-icon"><ShoppingBag size={21} aria-hidden="true" />{count > 0 && <sup>{count > 99 ? '99+' : count}</sup>}</span><span>Cart</span></NavLink>
      <NavLink to="/contact"><MessageCircle size={21} aria-hidden="true" /><span>Contact</span></NavLink>
    </nav>
    {drawer && <div className="cart-overlay"><button className="cart-backdrop" aria-label="Close cart" onClick={() => setDrawer(false)} /><aside className="cart-panel" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div className="store-row"><h2>Your cart ({count})</h2><button className="icon-button" onClick={() => setDrawer(false)} aria-label="Close cart"><X /></button></div>
      <CartContents {...context} />
      <WhatsAppOrder lines={lines} total={total} priceOf={unitPrice} />
      <Link to={lines.length ? '/checkout' : '/shop'} onClick={() => setDrawer(false)} className="store-button">{lines.length ? 'Proceed to checkout' : 'Keep shopping'} <ArrowRight size={17} /></Link>
    </aside></div>}
  </div>
}

function Card({ product }) {
  const reducedMotion = useReducedMotion()
  const { saved, toggleSaved, add } = useOutletContext()
  const variants = activeVariants(product)
  const [selectedPack, setSelectedPack] = useState('')
  const variant = variants.find(item => item.id === selectedPack) || availablePack(product) || variants[0]
  return <motion.article className="spice-card" initial={false} whileInView={reducedMotion ? {} : { opacity:[0.65,1], y:[18,0] }} viewport={{ once:true, amount:0.15 }} transition={{duration:0.45,ease:'easeOut'}}>
    <Link className="spice-visual" to={'/shop/' + product.slug}><Pack product={product} /></Link>
    <button className="favorite icon-button" aria-label={`Save ${product.name}`} aria-pressed={saved.includes(product.slug)} onClick={() => toggleSaved(product.slug)}><Heart size={17} fill={saved.includes(product.slug) ? 'currentColor' : 'none'} /></button>
    <Link className="product-title" to={'/shop/' + product.slug}>{product.name}</Link>
    <small>{product.category_name}</small>
    {variants.length > 0 && <select className="card-pack-select" aria-label={product.name + " pack size"} value={variant?.id || ""} onChange={event => setSelectedPack(event.target.value)}>{variants.map(pack => <option key={pack.id} value={pack.id}>{pack.name}{pack.stock < wholesaleMinimum(product,pack) ? " · Unavailable" : ""}</option>)}</select>}
    {product.id ? <div className="store-row product-buy"><strong>{money(unitPrice(product, variant))}</strong>
      <button className="store-button" disabled={variants.length ? !variant || variant.stock < wholesaleMinimum(product, variant) : product.stock < wholesaleMinimum(product)} onClick={event => add(product, variant, 1, true, event.currentTarget)}>Add</button></div>
      : <Link className="product-preview" to={'/shop/' + product.slug}>View spice <ArrowRight size={13} /></Link>}
  </motion.article>
}


const campaignImages = ['chilli','turmeric','coriander','garam-masala','chicken-kabab','fish-fry']

function CampaignHero() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [manualPause, setManualPause] = useState(false)
  const reducedMotion = useReducedMotion()
  const touchStart = useRef(null)
  useEffect(() => {
    if (paused || manualPause || reducedMotion) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(current => (current + 1) % collection.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [paused, manualPause, reducedMotion, index])
  return <div className={'campaign-carousel' + (paused || manualPause || reducedMotion ? ' is-paused' : '')} style={{'--spice-dust':['#db682f','#e8b42d','#c1b267','#a6783f','#df883d','#c8a25a'][index]}} role="region" aria-label="Desora spice collection" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false) }} onTouchStart={event => { touchStart.current = event.touches[0].clientX }} onTouchEnd={event => {
    if (touchStart.current === null) return
    const distance = event.changedTouches[0].clientX - touchStart.current
    touchStart.current = null
    if (Math.abs(distance) > 40) setIndex(current => (current + (distance < 0 ? 1 : -1) + collection.length) % collection.length)
  }} onKeyDown={event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      setIndex(current => (current + (event.key === 'ArrowRight' ? 1 : -1) + collection.length) % collection.length)
    }
  }}>
    {collection.map((product, position) => <Link key={product.slug} to={'/shop/' + product.slug} className={'campaign-hero campaign-slide' + (position === index ? ' is-active' : '')} aria-label={'Shop Desora ' + product.name} aria-hidden={position !== index} tabIndex={position === index ? 0 : -1}>
      <img src={'/images/hero/' + campaignImages[position] + '-campaign.png'} alt={'Desora ' + product.name + ' pouch with ground spice powder and ingredients'} fetchPriority={position === 0 ? 'high' : 'auto'} decoding="async" />
    </Link>)}
    {!reducedMotion && <div className="spice-dust" key={'dust-' + index} aria-hidden="true">{Array.from({length:14},(_,i) => <i key={i} style={{'--n':i}} />)}</div>}
    <div className="campaign-pagination" role="group" aria-label="Choose a spice">
      {collection.map((product,position) => <button key={product.slug} type="button" className={index === position ? 'is-selected' : ''} aria-label={'Show ' + product.name} aria-pressed={index === position} onClick={() => setIndex(position)}><span key={index + '-' + position} /></button>)}
      <button className="campaign-pause" type="button" aria-label={manualPause ? 'Play hero slideshow' : 'Pause hero slideshow'} aria-pressed={manualPause} onClick={() => setManualPause(value => !value)}>{manualPause ? <Play size={13} /> : <Pause size={13} />}</button>
    </div>
  </div>
}

export function Home() {
  const { catalog, recent } = useOutletContext()
  const recentlyViewed = recent.map(slug => catalog.find(item => item.slug === slug)).filter(Boolean)
  const [banners, setBanners] = useState([])
  useEffect(() => {
    let active = true
    get('/catalog/ad-banners/').then(result => { if (active && result.ok) setBanners(extractList(result.data)) }).catch(() => {})
    return () => { active = false }
  }, [])
  const featured = catalog.filter(product => product.is_featured)
  const spices = (featured.length ? featured : catalog.length ? catalog : collection).slice(0, 6)
  return <>
    <section className="store-hero"><div className="hero-inner">
      <CampaignHero />
    </div></section>
    <div className="benefits"><span><PackageCheck /> Carefully packed</span><span><Store /> Retail and wholesale</span><span><Truck /> {import.meta.env.VITE_STOREFRONT_MODE === 'static' ? 'Confirm delivery on WhatsApp' : 'PIN code delivery check'}</span></div>
    <section className="store-section"><h2>Shop by Flavour</h2><div className="flavour-grid">{[0, 3, 4, 5].map(index => <Link to={'/shop?category=' + encodeURIComponent(collection[index].category_name)} key={index}><Pack product={collection[index]} /><strong>{collection[index].category_name}</strong></Link>)}</div></section>
    <section className="store-section"><div className="store-row"><h2>{catalog.length ? 'Featured Spices' : 'Explore Our Spices'}</h2><Link to="/shop">View all <ArrowRight size={15} /></Link></div><div className="spice-grid">{spices.map(product => <Card key={product.slug} product={product} />)}</div></section>
    {banners.length > 0 && <section className="store-section store-promotions" aria-label="Desora promotions">{banners.filter(banner => banner.image_url).map(banner => {
      const promotion = <img src={banner.image_url} alt={banner.title || 'Desora promotion'} loading="lazy" />
      return /^(https?:\/\/|\/(?!\/))/.test(banner.link_url || '') ? <a key={banner.id} href={banner.link_url}>{promotion}</a> : <div key={banner.id}>{promotion}</div>
    })}</section>}
    <SpiceStories catalog={catalog} renderPack={product => <Pack product={product} />} />
    <HomeFeatures catalog={catalog} renderPack={product => <Pack product={product} />} />
    <FlavourShelf products={spices} renderCard={product => <Card product={product} />} />
    {recentlyViewed.length > 0 && <section className="store-section recently-viewed"><h2>Pick up where you left off</h2><div className="spice-grid">{recentlyViewed.map(product => <Card key={product.slug} product={product} />)}</div></section>}
  </>
}

export function Shop({ wishlist = false }) {
  const { catalog, catalogState, saved } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const category = params.get('category') || ''
  const candidates = catalog.length ? catalog : collection
  const categories = [...new Set(candidates.map(item => item.category_name))]
  const visible = candidates.filter(item => (!wishlist || saved.includes(item.slug)) &&
    (!category || item.category_name === category) && (!params.has('in_stock') || hasStock(item)) && item.name.toLowerCase().includes(query.toLowerCase().trim()))
  if (params.get('sort') === 'price') visible.sort((a,b) => startingPrice(a) - startingPrice(b))
  if (params.get('sort') === 'price-desc') visible.sort((a,b) => startingPrice(b) - startingPrice(a))
  if (params.get('sort') === 'name') visible.sort((a,b) => a.name.localeCompare(b.name))
  return <section className="store-section page-section">
    <h1>{wishlist ? 'Your Wishlist' : 'Shop All Products'}</h1>
    {import.meta.env.VITE_STOREFRONT_MODE === 'static' && <p>Indicative prices. Confirm current prices, availability and delivery with Desora on WhatsApp.</p>}
    {!wishlist && <div className="shop-controls">
      <label><Search size={18} /><input type="search" aria-label="Search spices" placeholder="Search spices" autoFocus={params.has('search')} value={query} onChange={event => setParams(previous => { if(event.target.value) previous.set("q",event.target.value); else previous.delete("q"); return previous }, {replace:true})} /></label>
      <select aria-label="Category" value={category} onChange={event => setParams(previous => { previous.set('category', event.target.value); return previous })}><option value="">All flavours</option>{categories.map(name => <option key={name}>{name}</option>)}</select>
      <select aria-label="Sort products" value={params.get('sort') || ''} onChange={event => setParams(previous => { previous.set('sort', event.target.value); return previous })}><option value="">Featured</option><option value="price">Price, low to high</option><option value="price-desc">Price, high to low</option><option value="name">Name, A–Z</option></select>
      <label><input type="checkbox" checked={params.has("in_stock")} onChange={event => setParams(previous => { if(event.target.checked) previous.set("in_stock","1"); else previous.delete("in_stock"); return previous })} /> In stock only</label>
      {(query || category || params.has("in_stock") || params.has("sort")) && <button className="store-button outline" onClick={() => setParams({})}>Clear filters</button>}
    </div>}
    {catalogState === 'error' && <p role="status">Live availability is temporarily unavailable.</p>}
    {visible.length ? <div className="spice-grid">{visible.map(product => <Card product={product} key={product.slug} />)}</div> : <p>{wishlist ? 'Save spices with the heart button.' : 'No spices match your search.'}</p>}
  </section>
}

export function Product() {
  const navigate = useNavigate()
  const { slug } = useParams()
  const { catalog, add, recordViewed, saved, toggleSaved } = useOutletContext()
  const product = catalog.find(item => item.slug === slug) || collection.find(item => item.slug === slug)
  const [variantId, setVariantId] = useState('')
  const [zoomed, setZoomed] = useState(false)
  const [imageIndex, setImageIndex] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [reviews, setReviews] = useState([])
  useEffect(() => {
    if (!product?.id) return
    let active = true
    get('/catalog/reviews/', { product: product.id }).then(result => { if (active && result.ok) setReviews(extractList(result.data)) }).catch(() => {})
    return () => { active = false }
  }, [product?.id])
  useEffect(() => { setVariantId(''); setQuantity(1); setReviews([]); setZoomed(false); setImageIndex(0) }, [slug])
  useEffect(() => { if(product?.id) recordViewed(product.slug) }, [product?.id, product?.slug])
  if (!product) return <section className="store-section"><h1>Spice unavailable</h1><Link to="/shop">Return to shop</Link></section>
  const variants = activeVariants(product)
  const variant = variants.find(item => item.id === variantId) || availablePack(product) || variants[0]
  const stock = variant?.stock ?? product.stock ?? 0
  const minimum = wholesaleMinimum(product,variant)
  const selectedQuantity = Math.max(minimum,quantity)
  const purchasable = Boolean(product.id) && stock >= selectedQuantity && Number.isInteger(selectedQuantity)
  const gallery = [...new Set([product.image_url,...(product.image_urls || [])].filter(value => typeof value === 'string' && value))]
  const related = catalog.filter(item => item.id !== product.id).sort((a,b) => Number(b.category_name === product.category_name) - Number(a.category_name === product.category_name)).slice(0,4)
  const displayProduct = gallery[imageIndex] ? {...product,image_url:gallery[imageIndex]} : product
  return <div className="product-page">
    <nav className="store-section product-breadcrumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span><Link to="/shop">Spices</Link><span>/</span><span>{product.name}</span></nav>
    <section className="store-section product-detail modern-product-detail">
      <div className="product-gallery">
        <button className={'detail-image product-image-button' + (zoomed ? ' is-zoomed' : '')} type="button" aria-label={zoomed ? 'Zoom out product image' : 'Zoom in product image'} aria-pressed={zoomed} onClick={() => setZoomed(value => !value)}><Pack product={displayProduct} /><span>{zoomed ? 'Tap to zoom out' : 'Take a closer look +'}</span></button>
        {gallery.length > 1 && <div className="product-thumbnails" role="group" aria-label="Product images">{gallery.map((url,index) => <button key={url} type="button" aria-label={'Product image ' + (index + 1)} aria-pressed={imageIndex === index} onClick={() => {setImageIndex(index);setZoomed(false)}}><img src={url} alt="" /></button>)}</div>}
      </div>
      <div className="modern-product-copy">
        <div className="product-copy-top"><p className="home-eyebrow">{product.category_name}</p><button type="button" className="icon-button" aria-label={'Save ' + product.name} aria-pressed={saved.includes(product.slug)} onClick={() => toggleSaved(product.slug)}><Heart size={21} fill={saved.includes(product.slug) ? 'currentColor' : 'none'} /></button></div>
        <h1>{product.name}</h1><p className="product-description">{product.description}</p>
        {product.id ? <>
          <div className="product-price-row"><strong>{money(unitPrice(product,variant))}</strong><span className={stock >= minimum ? 'product-stock' : 'product-stock unavailable'}>{stock >= minimum ? 'Available' : 'Currently unavailable'}</span></div>
          {variant?.wholesale_price != null || product.wholesale_price != null ? <p className="product-price-note">Your wholesale price · minimum {minimum} {minimum === 1 ? 'pack' : 'packs'}</p> : <p className="product-price-note">Select the pack that suits your kitchen.</p>}
          {variants.length > 0 && <fieldset className="pack-options modern-pack-options"><legend>Choose your pack</legend>{variants.map(item => <button key={item.id} type="button" aria-pressed={variant?.id === item.id} onClick={() => { setVariantId(item.id); setQuantity(wholesaleMinimum(product,item)) }}><strong>{item.name}</strong><small>{money(unitPrice(product,item))}</small>{item.stock < wholesaleMinimum(product,item) && <span>Unavailable</span>}</button>)}</fieldset>}
          <div className="product-purchase">
            <div className="product-quantity-control"><button type="button" aria-label="Decrease pack quantity" disabled={selectedQuantity <= minimum} onClick={() => setQuantity(value => Math.max(minimum,value-1))}>−</button><input aria-label="Pack quantity" type="number" min={minimum} max={Math.max(minimum,stock)} step="1" value={selectedQuantity} onChange={event => setQuantity(Number(event.target.value) || minimum)} /><button type="button" aria-label="Increase pack quantity" disabled={selectedQuantity >= stock} onClick={() => setQuantity(selectedQuantity+1)}>+</button></div>
            <button className="store-button product-add" disabled={!purchasable} onClick={event => add(product,variant,selectedQuantity,true,event.currentTarget)}><ShoppingBag size={18} /> Add to cart <span>{money(unitPrice(product,variant)*selectedQuantity)}</span></button>
            <button className="store-button product-buy-now" disabled={!purchasable} onClick={() => { add(product,variant,selectedQuantity,false); navigate("/checkout") }}>Buy now <ArrowRight size={17} /></button>
          </div>
          <div className="product-help-links"><Link to="/cart">Order through WhatsApp <ArrowRight size={14} /></Link><Link to="/wholesale">Buying for a business? <ArrowRight size={14} /></Link></div>
        </> : <p>Ordering is available once stock and pricing are published.</p>}
        <div className="product-information">
          {Object.entries({ Ingredients:product.ingredients, 'Nutritional information':product.nutrition_information, 'Storage and shelf life':[product.storage_instructions,product.shelf_life].filter(Boolean).join(' · ') }).map(([title,value]) => value && <details key={title}><summary>{title}</summary><p>{value}</p></details>)}
          {product.id && <details><summary>Customer reviews ({product.review_count || 0})</summary>{reviews.length ? reviews.map(review => <article key={review.id}><strong>{review.title || review.user_name}</strong><p>{review.rating}/5 · {review.content}</p></article>) : <p>Be the first to share your experience.</p>}</details>}
        </div>
      </div>
    </section>
    {related.length > 0 && <section className="store-section product-related"><div className="store-row"><h2>A little more for your spice cupboard</h2><Link to="/shop">Explore all <ArrowRight size={15} /></Link></div><div className="spice-grid">{related.map(item => <Card product={item} key={item.id} />)}</div></section>}
  </div>
}

function CartContents({ lines, change, total }) {
  return <>{lines.length ? <ul className="cart-lines">{lines.map(line => <li key={line.key}>
    <div><Pack product={line.item} /></div><span><strong>{line.item.name}</strong><small>{line.option?.name || line.item.unit_label}</small>{money(unitPrice(line.item, line.option))}</span>
    <div className="quantity"><button aria-label="Decrease quantity" onClick={() => change(line.key, line.quantity - 1)}>−</button>{line.quantity}<button aria-label="Increase quantity" disabled={line.quantity >= (line.option?.stock ?? line.item.stock)} onClick={() => change(line.key, line.quantity + 1)}>+</button></div>
  </li>)}</ul> : <p>Your cart is empty.</p>}
    {lines.length > 0 && <><p className="store-row cart-total"><span>Items subtotal</span><strong>{money(total)}</strong></p></>}</>
}

export function Cart() {
  const context = useOutletContext()
  return <section className="store-section narrow"><h1>Your Cart</h1><CartContents {...context} /><WhatsAppOrder lines={context.lines} total={context.total} priceOf={unitPrice} /><Link className="store-button" to={context.lines.length ? '/checkout' : '/shop'}>{context.lines.length ? 'Proceed to checkout' : 'Shop spices'}</Link></section>
}

export function Checkout() {
  const { user, loading } = useAuth()
  const context = useOutletContext()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [order, setOrder] = useState(null)
  const [review, setReview] = useState(null)
  const [draft, setDraft] = useState({})
  const [addresses, setAddresses] = useState([])
  useEffect(() => {
    if (!user || user.role === 'ADM') return
    let active = true
    get('/auth/addresses/').then(result => { if (active && result.ok) setAddresses(result.data) }).catch(() => {})
    return () => { active = false }
  }, [user])
  const [delivery, setDelivery] = useState(null)
  const [pin, setPin] = useState('')
  async function checkPin() {
    const requestedPin = pin
    setDelivery(null)
    try {
      const result = await post('/serviceability/check/', { postal_code: pin })
      setDelivery({ ...result.data, requestedPin })
    } catch { setDelivery({ requestedPin, message: 'Unable to check delivery right now.' }) }
  }
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const address = Object.fromEntries(new FormData(event.currentTarget))
      const payload = { ...address, payment_method: 'cod', items: context.lines.map(({ product, variant, quantity }) => ({ product, variant, quantity })) }
      const result = await post('/orders/quote/', payload)
      if (!result.ok) throw new Error(result.data?.detail || 'Unable to review your order.')
      setDraft(address)
      setReview({ payload, quote: result.data, items: context.lines, requestId: crypto.randomUUID() })
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  async function placeOrder() {
    setBusy(true)
    setError('')
    try {
      const result = await post('/orders/', { ...review.payload, confirmed_total: review.quote.total_amount, checkout_request_id: review.requestId })
      if (!result.ok) throw new Error(result.data?.detail || 'Unable to place order.')
      setOrder(result.data)
      context.clearCart()
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <section className="store-section narrow"><h1>Checkout</h1>
    {order ? <div role="status"><h2>Order placed</h2><p>{order.order_number} · {money(order.total_amount)}</p><Link className="store-button" to="/orders">View orders</Link></div>
      : loading ? <p>Loading account…</p> : (!user || user.role === 'ADM') ? <><p>Review your cart and send your order details through WhatsApp.</p><CartContents {...context} /><WhatsAppOrder lines={context.lines} total={context.total} priceOf={unitPrice} /></>
      : !context.lines.length ? <><p>Add a spice to your cart to continue.</p><Link to="/shop">Shop spices</Link></>
      : review ? <div className="store-form">
        <h2>Review your order</h2>
        <p>{[review.payload.shipping_full_name, review.payload.shipping_address, review.payload.shipping_city, review.payload.shipping_state, review.payload.shipping_postal_code].join(', ')}</p>
        <p>Cash on delivery</p>
        <ul className="cart-lines">{review.items.map(line => <li key={line.key} style={{gridTemplateColumns:"1fr auto"}}><span>{line.item.name}{line.option ? " · " + line.option.name : ""}</span><strong>× {line.quantity}</strong></li>)}</ul>
        {[['Items subtotal','subtotal'], ['Discounts','discount_amount'], ['Delivery','delivery_fee'], ['Total','total_amount']].map(([label,key]) => <p key={key} className="store-row"><span>{label}</span><strong>{money(review.quote[key])}</strong></p>)}
        <p>Includes {money(Number(review.quote.cgst_amount) + Number(review.quote.sgst_amount))} GST</p>
        {error && <p className="store-error" role="alert">{error}</p>}
        <button className="store-button" disabled={busy} onClick={placeOrder}>{busy ? 'Placing order…' : 'Place order'}</button>
        <button className="store-button outline" disabled={busy} onClick={() => { setReview(null); setError("") }}>Edit delivery details</button>
      </div> : <form className="store-form" onSubmit={submit}>
        <h2>Delivery address</h2>
        {addresses.length > 0 && <label>Use saved address<select defaultValue="" onChange={event => {
          const address = addresses.find(item => item.id === event.target.value)
          if (!address) return
          setDraft(current => ({ ...current, shipping_address:address.address, shipping_city:address.city, shipping_state:address.state }))
          setPin(address.postal_code)
          setDelivery(null)
        }}><option value="">Choose an address</option>{addresses.map(address => <option key={address.id} value={address.id}>{address.address}, {address.city}</option>)}</select></label>}
        <Link to="/account/addresses">Manage saved addresses</Link>
        {[['shipping_full_name','Full name'],['shipping_phone','Mobile number'],['shipping_address','Street address'],['shipping_city','City'],['shipping_state','State']].map(([name,label]) => <label key={name}>{label}<input name={name} value={draft[name] || ""} onChange={event => setDraft(current => ({ ...current, [name]:event.target.value }))} required /></label>)}
        <label>PIN code<input name="shipping_postal_code" required pattern="[1-9][0-9]{5}" inputMode="numeric" maxLength="6" value={pin} onChange={event => { setPin(event.target.value); setDelivery(null) }} /></label>
        <button className="store-button outline" type="button" disabled={!/^[1-9][0-9]{5}$/.test(pin)} onClick={checkPin}>Check delivery</button>
        {delivery?.requestedPin === pin && <p role="status">{delivery.message}</p>}
        <label>Coupon code (optional)<input name="coupon_code" maxLength="50" defaultValue={draft.coupon_code || ""} /></label>
        <h2>Payment</h2><p>Cash on delivery</p>
        <CartContents {...context} />
        {delivery?.serviceable && delivery.requestedPin === pin && <p className="store-row"><span>Delivery</span><strong>{money(Number(delivery.area?.delivery_fee || 0))}</strong></p>}
        {error && <p className="store-error" role="alert">{error}</p>}
        <button className="store-button" disabled={busy || (!delivery?.serviceable || delivery.requestedPin !== pin)}>{busy ? 'Checking order…' : 'Review order'}</button>
      </form>}
  </section>
}
