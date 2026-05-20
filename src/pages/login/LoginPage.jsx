// frontend-ems/src/pages/login/LoginPage.jsx
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import './efortech-login.css'
import efortechLogo from '../../assets/efortech_logo.png'

function LoginPage({ onLoginSuccess }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const reason = new URLSearchParams(location.search).get('reason')
  const infoMessage = reason === 'auth' ? 'Session ended. Please sign in again.' : ''
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setLoading(true)

    try {
      const trimmedUsername = username.trim()
      if (!trimmedUsername) {
        setErrorMessage('Username is required.')
        return
      }
      if (!password) {
        setErrorMessage('Password is required.')
        return
      }

      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ account: trimmedUsername, password, remember }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => null)
        setErrorMessage(errorData?.message || 'Sign in failed. Invalid username or password.')
        return
      }

      const sessionRes = await fetch('/api/session', {
        credentials: 'include'
      })

      if (!sessionRes.ok) {
        setErrorMessage('Failed to establish session.')
        return
      }

      const sessionData = await sessionRes.json()

      onLoginSuccess(sessionData)
      navigate('/portal', { replace: true })

      // eslint-disable-next-line no-unused-vars
    } catch (err) {
      setErrorMessage('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="efortech-page">
      <section className="efortech-login-card" aria-label="Efortech Sign In">
        <header className="efortech-brand">
          <img className="efortech-brand-logo" src={efortechLogo} alt="Efortech" />
        </header>

        <form className="efortech-form" onSubmit={handleSubmit}>
          <h2>Sign In</h2>
          {infoMessage && <p className="efortech-info">{infoMessage}</p>}

          <input type="text" disabled={loading} placeholder="Username" autoComplete="username"
            value={username} onChange={e => setUsername(e.target.value)} />

          <div className="efortech-password-wrap">
            <input type={showPassword ? 'text' : 'password'} disabled={loading} placeholder="Password"
              autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
            <button type="button" className="efortech-eye-btn" aria-label="Toggle password visibility"
              onClick={() => setShowPassword(p => !p)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className={`efortech-eye-icon ${showPassword ? 'is-open' : 'is-closed'}`}>
                <path d="M1.5 12s3.5-6.5 10.5-6.5S22.5 12 22.5 12 19 18.5 12 18.5 1.5 12 1.5 12Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                {!showPassword && <line x1="4" y1="20" x2="20" y2="4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
              </svg>
            </button>
          </div>

          <div className="efortech-form-row">
            <label>
              <input type="checkbox" disabled={loading} checked={remember} onChange={e => setRemember(e.target.checked)} />
              Remember
            </label>
          </div>

          <button className="efortech-submit" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
          {errorMessage && <p className="efortech-error">{errorMessage}</p>}
        </form>
      </section>
    </main>
  )
}

export default LoginPage
