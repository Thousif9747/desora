import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function AdminLogin() {
  const { login, logout, user, loading } = useAuth()
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    setSubmitting(true)
    try {
      const session = await login(form.get('email').trim(), form.get('password'))
      if (session.user.role !== 'ADM') {
        await logout()
        setError('This account does not have administrator access.')
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (user?.role === 'ADM') return <Navigate to="/admin" replace />

  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f2e6] p-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-2xl border border-stone-200 bg-white p-7 shadow-sm">
        <img src="/icons/desora.jpg" alt="Desora Foods" className="h-16 w-16 rounded-full" />
        <h1 className="font-display text-3xl font-bold text-[#174510]">Desora Spices Admin</h1>
        {new URLSearchParams(window.location.search).get('changed') === '1' && <p role="status">Password changed. Sign in with your new password.</p>}
        <label className="block text-sm font-semibold">Email
          <input className="mt-2 w-full rounded-lg border border-stone-300 p-3" name="email" type="email" autoComplete="username" required />
        </label>
        <label className="block text-sm font-semibold">Password
          <input className="mt-2 w-full rounded-lg border border-stone-300 p-3" name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button disabled={submitting || loading} className="w-full rounded-lg bg-[#174510] p-3 font-semibold text-white disabled:opacity-60">
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
