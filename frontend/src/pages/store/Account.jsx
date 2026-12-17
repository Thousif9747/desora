import OurStory from './OurStory'
import Recipes from './Recipes'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { downloadFile, extractList, get, post } from '../../api/client'
import { useAuth } from '../../context/AuthContext'

export function Account() {
  const { user, login, logout } = useAuth()
  const [params] = useSearchParams()
  const [stage, setStage] = useState('login')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setBusy(true)
    try {
      if (stage === 'login') await login(fields.email, fields.password)
      else if (stage === 'reset') {
        const address = fields.email.trim().toLowerCase()
        const response = await post('/auth/send-otp/', { email:address, purpose:'reset_password' })
        if (!response.ok) throw new Error(response.data?.detail || 'Could not request a reset code.')
        setEmail(address)
        setStage('new-password')
      } else if (stage === 'new-password') {
        const response = await post('/auth/set-password/', { email, ...fields })
        if (!response.ok) throw new Error(Object.values(response.data || {}).flat().join(' ') || 'Could not reset the password.')
        setStage('login')
      } else if (stage === 'register') {
        const response = await post('/auth/register/', { ...fields, channel:'email', accepted_terms:true })
        if (!response.ok) throw new Error(Object.values(response.data || {}).flat().join(' ') || 'Unable to register.')
        setEmail(fields.email.trim().toLowerCase())
        setStage('verify')
      } else {
        const response = await post('/auth/complete-registration/', { email, otp:fields.otp })
        if (!response.ok) throw new Error(response.data?.detail || 'Unable to verify the code.')
        setStage('login')
      }
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <section className="store-section narrow"><h1>My Account</h1>
    {user ? <div className="store-form"><p>Signed in as {user.email}</p><Link to={params.get('next') === 'checkout' ? '/checkout' : '/orders'} className="store-button">{params.get('next') === 'checkout' ? 'Continue checkout' : 'View orders'}</Link><Link to="/account/addresses">Saved addresses</Link><Link to="/wishlist">Wishlist</Link><Link to="/wholesale">Retail partner status</Link><button className="store-button outline" onClick={logout}>Sign out</button></div> :
      <form className="store-form" onSubmit={submit}>
        <h2>{{ login:'Sign in', register:'Create account', verify:'Verify email', reset:'Reset password', 'new-password':'Choose a new password' }[stage]}</h2>
        {stage === 'register' && <label>Full name<input name="full_name" autoComplete="name" required /></label>}
        {stage === 'register' && <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required /></label>}
        {['login','register','reset'].includes(stage) && <label>Email<input name="email" type="email" autoComplete="email" defaultValue={email} required /></label>}
        {['login','register'].includes(stage) && <label>Password<input name="password" type="password" autoComplete={stage === 'login' ? 'current-password' : 'new-password'} required /></label>}
        {stage === 'register' && <label><span><input type="checkbox" required /> I accept the <Link to="/terms">terms of service</Link></span></label>}
        {['verify','new-password'].includes(stage) && <label>Code sent to {email}<input name="otp" inputMode="numeric" pattern="[0-9]{6}" required /></label>}
        {stage === 'new-password' && <><label>New password<input name="new_password" type="password" minLength="8" autoComplete="new-password" required /></label><label>Confirm password<input name="confirm_password" type="password" minLength="8" autoComplete="new-password" required /></label></>}
        {error && <p className="store-error" role="alert">{error}</p>}
        <button className="store-button" disabled={busy}>{{ login:'Sign in', register:'Send verification code', verify:'Verify email', reset:'Send reset code', 'new-password':'Save new password' }[stage]}</button>
        {stage === 'login' && <button type="button" onClick={() => { setStage('reset'); setError('') }}>Forgot password?</button>}
        <button type="button" className="store-button outline" onClick={() => { setStage(stage === 'login' ? 'register' : 'login'); setError('') }}>{stage === 'login' ? 'Create an account' : 'Back to sign in'}</button>
      </form>}
  </section>
}

export function Orders() {
  const { user } = useAuth()
  const { id } = useParams()
  const [state, setState] = useState({ id:null, data:null, error:'' })
  useEffect(() => {
    if (!user) return
    let active = true
    get(id ? '/orders/' + id + '/' : '/orders/').then(result => {
      if (active) setState({ id, data:result.data, error: result.ok ? '' : 'Unable to load orders.' })
    }).catch(() => active && setState({ id, data:null, error:'Unable to load orders.' }))
    return () => { active = false }
  }, [id,user])
  const orders = state.id === id && state.data ? id ? [state.data] : extractList(state.data) : []
  return <section className="store-section narrow"><h1>{id ? 'Order Details' : 'My Orders'}</h1>
    {!user ? <Link className="store-button" to="/account">Sign in</Link> :
      state.id !== id ? <p>Loading orders…</p> : state.error ? <p role="alert">{state.error}</p> :
      orders.length ? <ul className="cart-lines">{orders.map(order => <li key={order.id} style={{ gridTemplateColumns:'1fr auto' }}><div><strong>{order.order_number}</strong><p>{order.current_status?.replaceAll('_', ' ')}</p>{id && order.payment?.id && ['APPROVED', 'COLLECTED'].includes(order.payment.current_status) && <button className="store-button outline" onClick={() => downloadFile('/payments/' + order.payment.id + '/download_receipt/', order.order_number + '.pdf')}>Download receipt</button>}{id && order.items?.map(item => <p key={item.id}>{item.product_name} × {item.quantity}</p>)}</div>{!id && <Link to={'/orders/' + order.id}>Track order</Link>}</li>)}</ul> :
      <p>No orders yet.</p>}
  </section>
}

const recipes = [
  ['Turmeric Rice','Fry cumin in a little oil, then stir in rinsed rice, turmeric and salt. Add water and cook until tender. Finish with lemon and fresh coriander.'],
  ['Garam Masala Chickpeas','Soften onion and garlic, add tomatoes and chickpeas, and simmer until the sauce thickens. Stir in garam masala just before serving.'],
  ['Pan-Fried Masala Fish','Pat the fish dry and coat with fish fry masala, lemon juice and a little oil. Pan-fry until cooked through and serve with fresh lime.'],
]
export function ContentPage({ page }) {
  const [published, setPublished] = useState([])
  useEffect(() => {
    if (page !== 'recipes') return
    let active = true
    get('/catalog/recipes/').then(result => { if (active && result.ok) setPublished(extractList(result.data)) }).catch(() => {})
    return () => { active = false }
  }, [page])
  if (page === 'story') return <OurStory />
  if (page === 'recipes') return <Recipes recipes={published.length ? published : recipes.map(([title, instructions]) => ({title, instructions}))} />
  const heading = { story:'Our Story', recipes:'Recipes', contact:'Contact', terms:'Terms of Service' }[page]
  return <section className="store-section narrow"><h1>{heading}</h1>
    {page === 'story' && <p>Desora Spices brings everyday Indian spice powders and traditional masala blends to home kitchens and retail partners.</p>}
    {page === 'contact' && <><p>Contact Desora for product enquiries, order updates and wholesale requirements.</p><p><a className="store-button" href="https://wa.me/919986835474" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></p><p><a href="tel:+919986835474">+91 99868 35474</a></p></>}
    {page === 'terms' && <p>Use accurate account and delivery details. Review each product, quantity and delivery PIN before placing your order. Availability is confirmed when the order is accepted.</p>}
  </section>
}
