import { useEffect, useState } from 'react'
import { get, patch } from '../../api/client'

export default function WhatsAppRequests({ onOrderConfirmed }) {
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState(1)
  const [revision, refresh] = useState(0)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    setData(null)
    setError('')
    get('/orders/whatsapp/', {page}).then(r => {
      if (!r.ok || !Array.isArray(r.data?.results)) throw new Error()
      if (active) setData(r.data)
    }).catch(() => { if (active) setError('Unable to load requests. Please refresh.') })
    return () => { active = false }
  }, [page, revision])

  async function update(reference, status) {
    setBusy(true)
    try {
      const result = await patch('/orders/whatsapp/' + reference + '/', {status})
      if (!result.ok) throw new Error(result.data?.detail || 'Could not update this request. Refresh to check its status.')
      if (result.data?.order_number) {
        setNotice(`Order ${result.data.order_number} is ready. Open it in Orders to mark payment collected.`)
        onOrderConfirmed()
      }
      refresh(n => n + 1)
    } catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }
  return <section className="mb-6 rounded-2xl border border-green-200 bg-white p-5 text-sm">
    <div className="flex justify-between gap-3">
      <h2 className="text-lg font-bold text-green-900">WhatsApp requests</h2>
      <button onClick={() => refresh(n => n+1)}>Refresh</button>
    </div>
    <p className="my-2 text-stone-600">Match the reference with the customer’s message. Confirming creates an order and reserves stock. Revenue updates after payment is collected.</p>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p>Loading…</p>}
    {data?.results.length === 0 && <p>No saved requests yet.</p>}
    {data?.results.map(row => <details key={row.reference} className="border-t py-3 break-words">
      <summary className="cursor-pointer font-semibold">{row.name} · {row.status} · {new Date(row.created_at).toLocaleString('en-IN')}</summary>
      <p className="mt-2">Reference {row.reference}</p>
      <p>{row.phone} · {row.address}</p>
      <p>{row.notes}</p>
      <ul className="my-3">{row.lines.map((line,i) => <li key={i}>{line.quantity} × {line.name} · {line.pack} · ₹{line.price} each</li>)}</ul>
      {row.status !== 'CANCELLED' && <div className="flex gap-4">
        <button disabled={busy} onClick={() => update(row.reference,'CONFIRMED')} className="rounded-lg bg-green-900 px-3 py-2 text-white">{row.status === 'PENDING' ? 'Confirm request' : 'Get order number'}</button>
        {row.status === 'PENDING' && <button disabled={busy} onClick={() => update(row.reference,'CANCELLED')}>Cancel request</button>}
      </div>}
    </details>)}
    <div className="flex gap-4">
      {page > 1 && <button onClick={() => setPage(p => p-1)}>Previous</button>}
      {data?.more && <button onClick={() => setPage(p => p+1)}>Next</button>}
    </div>
  </section>
}
