import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { get, post } from '../../api/client'
import { useAuth } from '../../context/AuthContext'

const statuses = { pending:'Under review', approved:'Approved', rejected:'Rejected', suspended:'Suspended' }

export default function Wholesale() {
  const { user, loading } = useAuth()
  const [application, setApplication] = useState(undefined)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!user) return
    let active = true
    get('/auth/retail-partner/').then(result => {
      if (!active) return
      if (result.ok) setApplication(result.data)
      else setError('Unable to load your application.')
    }).catch(() => active && setError('Unable to load your application.'))
    return () => { active = false }
  }, [user])
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await post('/auth/retail-partner/', new FormData(event.currentTarget))
      if (!result.ok) throw new Error(result.data?.detail || Object.values(result.data || {}).flat().join(' ') || 'Unable to submit your application.')
      setApplication(result.data)
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <section className="store-section narrow"><h1>Become a Retail Partner</h1>
    <p className="mb-5">Apply for Desora wholesale pricing for your grocery store, restaurant or distribution business.</p>
    {error && <p role="alert" className="store-error">{error}</p>}
    {loading ? <p>Loading…</p> : !user ? <a href="https://wa.me/919986835474?text=Hello%20Desora%20Spices%2C%20I%20would%20like%20to%20enquire%20about%20wholesale%20pricing%20and%20bulk%20orders." className="store-button" target="_blank" rel="noopener noreferrer">Enquire on WhatsApp</a> :
      application ? <div role="status"><h2>{statuses[application.status]}</h2><p>{application.business_name}</p>{application.status === 'approved' && <Link to="/wholesale/dashboard" className="store-button">Open wholesale account</Link>}</div> :
      application === undefined ? !error && <p>Loading application…</p> :
      <form className="store-form" onSubmit={submit}>
        <label>Business name<input name="business_name" maxLength="160" required /></label>
        <label>Owner name<input name="owner_name" maxLength="120" required /></label>
        <label>Mobile number<input name="mobile" type="tel" maxLength="20" required /></label>
        <label>Business type<select name="business_type" required defaultValue=""><option value="" disabled>Select business type</option>{['Grocery store','Supermarket','Restaurant','Distributor','Wholesaler','Other'].map(type => <option key={type}>{type}</option>)}</select></label>
        <label>GSTIN (optional)<input name="gst_number" maxLength="15" /></label>
        <label>Business proof (PDF up to 5 MB)<input name="proof_file" type="file" accept=".pdf,application/pdf" required /></label>
        <button className="store-button" disabled={busy}>{busy ? 'Submitting…' : 'Submit application'}</button>
      </form>}
  </section>
}
