import { useState } from 'react'
import { post } from '../../api/client'

export default function ChangePassword() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    if (fields.new_password !== fields.confirm_password) return setError('The new passwords do not match.')
    setBusy(true)
    setError('')
    try {
      const result = await post('/auth/change-password/', fields)
      if (result.status !== 204) return setError(result.data?.detail || 'Could not change password. Please try again.')
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      window.location.replace('/login?changed=1')
    } catch {
      setError('Could not verify the change. Check your connection and try signing in.')
    } finally { setBusy(false) }
  }
  return <form onSubmit={save} className="max-w-lg rounded-2xl border border-stone-200 bg-white p-6 space-y-5">
    <h1 className="font-display text-3xl font-bold text-green-950">Change password</h1>
    <p className="text-sm text-stone-600">Use at least 12 characters. Saving signs you out on all devices.</p>
    {Object.entries({current_password:'Current password',new_password:'New password',confirm_password:'Confirm new password'}).map(([name,label]) =>
      <label key={name} className="block text-sm font-semibold">{label}
        <input type="password" name={name} required maxLength={256} minLength={name==='current_password'?1:12}
          autoComplete={name==='current_password'?'current-password':'new-password'}
          className="mt-2 w-full rounded-lg border border-stone-300 p-3" />
      </label>)}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button disabled={busy} className="rounded-lg bg-green-900 px-5 py-3 font-semibold text-white disabled:opacity-60">{busy?'Saving…':'Save password'}</button>
  </form>
}
