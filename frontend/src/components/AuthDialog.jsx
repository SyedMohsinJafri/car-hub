import React, { useState } from 'react'
import { request } from '../api'

export default function AuthDialog({ onSuccess, onClose }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await request(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      })
      onSuccess(result)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dialog-scrim" onMouseDown={onClose}>
      <section className="account-dialog auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title" onMouseDown={(event) => event.stopPropagation()}>
        <button className="dialog-x" onClick={onClose} aria-label="Close dialog">×</button>
        <span className="eyebrow">Your next drive starts here</span>
        <h2 id="auth-title">{mode === 'login' ? 'Welcome back.' : 'Join the ride.'}</h2>
        <p>Access your bookings and keep every trip in one place.</p>
        <form onSubmit={submit}>
          {mode === 'register' && (
            <label>Your name<input autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} /></label>
          )}
          <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength="6" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error && <div className="inline-error" role="alert">{error}</div>}
          <button className="dialog-primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
        <button className="switch-auth" onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login') }}>
          {mode === 'login' ? 'New to CARHUB? Create an account' : 'Already have an account? Sign in'}
        </button>
      </section>
    </div>
  )
}
