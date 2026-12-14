import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { del, get, patch, post } from '../../api/client'
import { useAuth } from '../../context/AuthContext'

const fields = [['address', 'Street address'], ['city', 'City'], ['state', 'State'], ['postal_code', 'PIN code']]

export default function Addresses() {
  const { user, loading } = useAuth()
  const [addresses, setAddresses] = useState([])
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!user) return
    let active = true
    get('/auth/addresses/').then(result => {
      if (!active) return
      if (!result.ok) throw new Error('Unable to load addresses.')
      setAddresses(result.data)
      setReady(true)
    }).catch(failure => active && setError(failure.message))
    return () => { active = false }
  }, [user])

  async function save(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    data.is_primary = data.is_primary === 'on'
    setBusy(true)
    setError('')
    try {
      const result = editing.id
        ? await patch('/auth/addresses/update/', { ...data, id: editing.id })
        : await post('/auth/addresses/add/', data)
      if (!result.ok) throw new Error(Object.values(result.data || {}).flat().join(' ') || 'Unable to save address.')
      const list = await get('/auth/addresses/')
      if (!list.ok) throw new Error('Address saved. Reload to see your updated addresses.')
      setAddresses(list.data)
      setEditing(null)
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  async function remove(id) {
    setBusy(true)
    setError('')
    try {
      const result = await del('/auth/addresses/delete/?id=' + encodeURIComponent(id))
      if (!result.ok) throw new Error('Unable to remove address.')
      const list = await get('/auth/addresses/')
      if (!list.ok) throw new Error('Reload to see your updated addresses.')
      setAddresses(list.data)
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  return <section className="store-section narrow">
    <h1>Saved Addresses</h1>
    {error && <p role="alert" className="store-error">{error}</p>}
    {loading ? <p>Loading account…</p> : !user ? <Link to="/account" className="store-button">Sign in</Link> :
      !ready ? <p>Loading addresses…</p> : editing ? <form className="store-form" onSubmit={save}>
        {fields.map(([name, label]) => <label key={name}>{label}<input name={name} defaultValue={editing[name] || ''} required maxLength={name === 'address' ? 255 : 100} pattern={name === 'postal_code' ? '[1-9][0-9]{5}' : undefined} /></label>)}
        <label><span><input type="checkbox" name="is_primary" defaultChecked={editing.is_primary} /> Make primary address</span></label>
        <button className="store-button" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
        <button type="button" className="store-button outline" disabled={busy} onClick={() => setEditing(null)}>Cancel</button>
      </form> : <div className="store-form">
        {addresses.map(address => <article key={address.id} className="rounded-xl border border-stone-200 p-4">
          <strong>{address.is_primary ? 'Primary address' : 'Delivery address'}</strong>
          <p>{[address.address, address.city, address.state, address.postal_code].join(', ')}</p>
          <div className="flex gap-3 mt-3"><button className="store-button outline" disabled={busy} onClick={() => setEditing(address)}>Edit</button><button className="store-button outline" disabled={busy} onClick={() => remove(address.id)}>Remove</button></div>
        </article>)}
        {!addresses.length && <p>No saved addresses yet.</p>}
        <button className="store-button" onClick={() => setEditing({})}>Add address</button>
        <Link to="/checkout">Continue to checkout</Link>
      </div>}
  </section>
}
