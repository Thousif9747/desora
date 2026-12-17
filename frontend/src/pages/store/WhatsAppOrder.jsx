import { useEffect, useState } from 'react'
import { post } from '../../api/client'
import { MessageCircle } from 'lucide-react'

export function buildWhatsAppMessage(lines, total, customer = {}) {
  const money = value => new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR' }).format(value)
  return [
    '*Desora Spices order enquiry*',
    ...lines.map((line, index) => [
      '',
      (index + 1) + '. *' + line.item.name + '*',
      'Pack: ' + (line.option?.name || line.item.unit_label || 'Standard pack'),
      'Quantity: ' + line.quantity,
      'Unit price: ' + money(line.price),
      'Line total: ' + money(line.price * line.quantity),
      'Product: ' + window.location.origin + '/shop/' + line.item.slug,
    ].join('\n')),
    '',
    '*Items subtotal: ' + money(total) + '*',
    'Please confirm availability, delivery charges and the final total.',
    '',
    'Name: ' + (customer.name || ''),
    'Phone: ' + (customer.phone || ''),
    'Delivery address: ' + (customer.address || ''),
    ...(customer.notes ? ['Notes: ' + customer.notes] : []),
  ].join('\n')
}

export default function WhatsAppOrder({ lines, total, priceOf }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState(false)
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const items = JSON.stringify(lines.map(({item,option,quantity}) => ({
    slug:item.slug, pack:option?.name || item.unit_label || 'Standard pack', quantity,
  })))
  useEffect(() => { setMessage(''); setDraft(null) }, [items, total])
  const number = (import.meta.env.VITE_WHATSAPP_NUMBER || '919986835474').replace(/[^0-9]/g, '')
  const configured = /^[1-9][0-9]{7,14}$/.test(number)
  if (!lines.length) return null

  function prepare(event) {
    event.preventDefault()
    const customer = Object.fromEntries(new FormData(event.currentTarget))
    customer.address = customer.address.trim() + ', PIN ' + customer.pin
    delete customer.pin
    setDraft({ ...customer, lines:JSON.parse(items), reference:crypto.randomUUID() })
    setNotice('')
    setMessage(buildWhatsAppMessage(lines.map(line => ({ ...line, price:priceOf(line.item, line.option) })), total, customer))
    setCopied(false)
  }
  async function saveRequest() {
    setSaving(true)
    try {
      const result = await post('/orders/whatsapp/', {...draft, consent:true})
      if (!result.ok || result.data?.reference !== draft.reference) throw new Error()
      setMessage(value => value + '\nReference: ' + draft.reference)
      setNotice('Saved as pending. Send the message so Desora can confirm your request.')
      setDraft(null)
    } catch {
      setNotice('Save could not be verified. Retry or continue directly on WhatsApp.')
    } finally { setSaving(false) }
  }
  const link = 'https://wa.me/' + number + '?text=' + encodeURIComponent(message)
  const longMessage = link.length > 1800

  return <div className="whatsapp-order">
    <button className="store-button whatsapp-button" type="button" onClick={() => { setOpen(value => !value); setMessage('') }}><MessageCircle size={18} /> Order on WhatsApp</button>
    {open && <div className="store-form whatsapp-details">
      <h2>WhatsApp order</h2>
      <form className="store-form" onSubmit={prepare} onChange={() => setMessage('')}>
        <label>Your name<input name="name" autoComplete="name" maxLength="100" required /></label>
        <label>Mobile number<input name="phone" type="tel" autoComplete="tel" maxLength="25" required /></label>
        <label>Delivery address<textarea name="address" autoComplete="street-address" maxLength="488" required /></label>
        <label>Indian PIN code<input name="pin" inputMode="numeric" autoComplete="postal-code" pattern="[1-9][0-9]{5}" maxLength="6" title="Enter a six-digit Indian PIN code" required /></label>
        <label>Notes (optional)<textarea name="notes" maxLength="500" /></label>
        <button className="store-button outline" type="submit">Review WhatsApp message</button>
      </form>
      {message && <>
        <pre className="whatsapp-preview">{message}</pre>
        {draft && <div className="space-y-2">
          <p>Optional. Saving shares your contact details, address, notes and items with Desora for follow-up, even if you don’t send the WhatsApp message.</p>
          <button type="button" className="store-button outline" disabled={saving} onClick={saveRequest}>{saving ? 'Saving…' : 'I agree, save my request'}</button>
        </div>}
        {notice && <p role="status">{notice}</p>}
        {longMessage && <><p>Copy the complete message and paste it into the WhatsApp chat.</p><button className="store-button outline" type="button" onClick={async () => { try { await navigator.clipboard.writeText(message); setCopied(true) } catch { setCopied(false) } }}>{copied ? 'Copied' : 'Copy order message'}</button></>}
        {!saving && (configured ? <a className="store-button whatsapp-button" href={longMessage ? 'https://wa.me/' + number : link} target="_blank" rel="noopener noreferrer">{draft ? 'Open WhatsApp without saving' : 'Open WhatsApp'}</a> : <p role="status">WhatsApp ordering will be available once the store contact number is configured.</p>)}
        <p>Send the message in WhatsApp to request confirmation from Desora.</p>
      </>}
    </div>}
  </div>
}
