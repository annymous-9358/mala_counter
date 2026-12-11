import { useState } from 'react'
import { isNativeApp } from '../lib/platform'
import { authErrorMessage, googleEnabled, sendLoginCode, signInWithGoogle, verifyLoginCode } from '../lib/supabase'

/** Sign in with an emailed code (or the link in the same email). */
export default function AuthForm({ onSignedIn, submitLabel = 'Send code' }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState('email') // email | code
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const send = async e => {
    e?.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(clean)) {
      setError('Enter a valid email address.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await sendLoginCode(clean)
      setEmail(clean)
      setStep('code')
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const verify = async e => {
    e.preventDefault()
    const token = code.replace(/\D/g, '')
    if (token.length < 6) {
      setError('Enter the code from the email.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const user = await verifyLoginCode(email, token)
      onSignedIn?.(user)
    } catch (err) {
      setError(authErrorMessage(err))
      setBusy(false)
    }
  }

  const google = async () => {
    setError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(authErrorMessage(err))
    }
  }

  if (step === 'code') {
    return (
      <form className="auth-form" onSubmit={verify}>
        <p className="muted small">
          We sent an email to <strong className="text">{email}</strong>.{' '}
          {isNativeApp
            ? 'Enter the code from the email below.'
            : 'Tap the sign-in link in it — you will be signed in on this website. If the email shows a code, you can enter it here instead.'}
        </p>
        <p className="muted small">Not there? Check your spam folder.</p>
        <label className="field">
          Code from the email
          <input
            className="code-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            autoFocus
          />
        </label>
        {error && <p className="error-text">{error}</p>}
        <button type="submit" className="btn-primary wide" disabled={busy}>
          {busy ? 'Checking…' : 'Sign in'}
        </button>
        <div className="row-between">
          <button type="button" className="link-btn" onClick={() => setStep('email')}>
            Change email
          </button>
          <button type="button" className="link-btn" onClick={send} disabled={busy}>
            Send a new code
          </button>
        </div>
      </form>
    )
  }

  return (
    <form className="auth-form" onSubmit={send}>
      <label className="field">
        Email
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </label>
      {error && <p className="error-text">{error}</p>}
      <button type="submit" className="btn-primary wide" disabled={busy}>
        {busy ? 'Sending…' : submitLabel}
      </button>
      {googleEnabled && (
        <button type="button" className="btn-ghost wide" onClick={google}>
          Continue with Google
        </button>
      )}
      <p className="muted small center">No password needed. We email you a sign-in link{isNativeApp ? ' and code' : ''}.</p>
    </form>
  )
}
