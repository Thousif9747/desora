import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { get, post } from '../../api/client'
import { useAuth } from '../../context/AuthContext'

export default function WholesaleDashboard() {
  const { user } = useAuth()
  const { catalog, add } = useOutletContext()
  const [partner, setPartner] = useState(undefined)
  const [quotes, setQuotes] = useState([])
  const [quantities, setQuantities] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!user) return
    let active = true
    Promise.all([get('/auth/retail-partner/'), get('/auth/quotations/')]).then(([application, requests]) => {
      if (!active) return
      if (!application.ok || !requests.ok) throw new Error('Unable to load your wholesale account.')
      setPartner(application.data)
      setQuotes(requests.data)
    }).catch(failure => active && setError(failure.message))
    return () => { active = false }
  }, [user])

  async function requestQuote(event) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    setBusy(true)
    try {
      const result = await post('/auth/quotations/', Object.fromEntries(new FormData(form)))
      if (!result.ok) throw new Error(Object.values(result.data || {}).flat().join(' ') || 'Unable to submit request.')
      setQuotes(current => [result.data, ...current])
      form.reset()
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  const packs = catalog.flatMap(product => product.variants?.filter(pack => pack.is_active && pack.wholesale_price != null).map(pack => ({product, pack})) || [])
  return <section className="store-section page-section">
    <h1>Wholesale Account</h1>
    {error && <p role="alert" className="store-error">{error}</p>}
    {!user ? <a className="store-button" href="https://wa.me/919986835474?text=Hello%20Desora%20Spices%2C%20I%20would%20like%20to%20enquire%20about%20wholesale%20pricing%20and%20bulk%20orders." target="_blank" rel="noopener noreferrer">Request wholesale pricing on WhatsApp</a> :
      partner === undefined ? <p>Loading wholesale account…</p> :
      partner?.status !== 'approved' ? <Link className="store-button" to="/wholesale">View retailer application</Link> :
      <div className="store-form">
        <h2>{partner.business_name}</h2>
        <Link to="/orders">Your orders and receipts</Link>
        <h2>Bulk order</h2>
        <div className="overflow-auto"><table className="w-full text-left"><thead><tr><th>Product</th><th>Pack</th><th>Wholesale price</th><th>Quantity</th><th /></tr></thead>
          <tbody>{packs.map(({product,pack}) => <tr key={pack.id}>
            <td className="p-3">{product.name}</td><td>{pack.name}</td><td>₹{pack.wholesale_price}</td>
            <td><input className="w-20" type="number" min={pack.wholesale_minimum || 1} max={pack.stock} aria-label={product.name + ' ' + pack.name + ' quantity'} value={quantities[pack.id] ?? pack.wholesale_minimum ?? 1} onChange={event => setQuantities(current => ({...current, [pack.id]:Number(event.target.value)}))} /></td>
            <td><button className="store-button" disabled={!pack.stock || (quantities[pack.id] ?? pack.wholesale_minimum ?? 1) > pack.stock || (quantities[pack.id] ?? pack.wholesale_minimum ?? 1) < (pack.wholesale_minimum || 1)} onClick={() => add(product,pack,quantities[pack.id] ?? pack.wholesale_minimum ?? 1)}>Add</button></td>
          </tr>)}</tbody></table></div>
        {!packs.length && <p>Wholesale packs will appear here when prices are published.</p>}
        <form className="store-form" onSubmit={requestQuote}>
          <h2>Request a quotation</h2>
          <label>Products, pack sizes and quantities<textarea name="requirements" minLength="10" maxLength="5000" rows="4" required /></label>
          <button className="store-button" disabled={busy}>{busy ? 'Submitting…' : 'Request quotation'}</button>
        </form>
        {quotes.map(quote => <article className="rounded-xl border border-stone-200 p-4" key={quote.id}><strong>{quote.status}</strong><p className="whitespace-pre-line">{quote.requirements}</p>{quote.response && <p className="whitespace-pre-line mt-3">{quote.response}</p>}</article>)}
      </div>}
  </section>
}
