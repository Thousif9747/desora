import { useState } from 'react'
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
  const number = (import.meta.env.VITE_WHATSAPP_NUMBER || '919986835474').replace(/[^0-9]/g, '')
  const configured = /^[1-9][0-9]{7,14}$/.test(number)
  if (!lines.length) return null

  function prepare(event) {
    event.preventDefault()
    const customer = Object.fromEntries(new FormData(event.currentTarget))
    setMessage(buildWhatsAppMessage(lines.map(line => ({ ...line, price:priceOf(line.item, line.option) })), total, customer))
    setCopied(false)
  }
  const link = 'https://wa.me/' + number + '?text=' + encodeURIComponent(message)
  const longMessage = link.length > 1800

  return <div className="whatsapp-order">
    <button className="store-button whatsapp-button" type="button" onClick={() => { setOpen(value => !value); setMessage('') }}><MessageCircle size={18} /> Order on WhatsApp</button>
    {open && <div className="store-form whatsapp-details">
      <h2>WhatsApp order</h2>
      <form className="store-form" onSubmit={prepare}>
        <label>Your name<input name="name" autoComplete="name" maxLength="100" required /></label>
        <label>Mobile number<input name="phone" type="tel" autoComplete="tel" maxLength="25" required /></label>
        <label>Delivery address and PIN code<textarea name="address" autoComplete="street-address" maxLength="500" required /></label>
        <label>Notes (optional)<textarea name="notes" maxLength="500" /></label>
        <button className="store-button outline" type="submit">Review WhatsApp message</button>
      </form>
      {message && <>
        <pre className="whatsapp-preview">{message}</pre>
        {longMessage && <><p>Copy the complete message and paste it into the WhatsApp chat.</p><button className="store-button outline" type="button" onClick={async () => { try { await navigator.clipboard.writeText(message); setCopied(true) } catch { setCopied(false) } }}>{copied ? 'Copied' : 'Copy order message'}</button></>}
        {configured ? <a className="store-button whatsapp-button" href={longMessage ? 'https://wa.me/' + number : link} target="_blank" rel="noopener noreferrer">Open WhatsApp</a> : <p role="status">WhatsApp ordering will be available once the store contact number is configured.</p>}
        <p>Send the message in WhatsApp to request confirmation from Desora.</p>
      </>}
    </div>}
  </div>
}
