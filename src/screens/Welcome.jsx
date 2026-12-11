import { useState } from 'react'
import { TRADITIONS, syncEnabled } from '../lib/store'
import { ANDROID_APK_URL, isAndroidWeb } from '../lib/platform'
import AuthForm from './AuthForm'
import { Icon } from './ui'

const TARGETS = [
  { value: 108, label: '108', sub: 'Full mala' },
  { value: 27, label: '27', sub: 'Short' },
  { value: 1008, label: '1008', sub: 'Long jaap' },
  { value: null, label: '∞', sub: 'No limit' },
]

/** First-visit setup: tradition → mantra and count → optional account. */
export default function Welcome({ mantras, account, adopting, onSaveMantra, onFinish }) {
  const [step, setStep] = useState('hello') // hello | tradition | mantra | account | signin
  const [tradition, setTradition] = useState(null)
  const [mantraId, setMantraId] = useState(null)
  const [target, setTarget] = useState(108)
  const [own, setOwn] = useState(null) // { name, text } while adding own mantra

  const trad = TRADITIONS.find(t => t.id === tradition)
  const shown = trad?.mantras ? trad.mantras.map(id => mantras.find(m => m.id === id)).filter(Boolean) : mantras

  const pickTradition = id => {
    setTradition(id)
    const t = TRADITIONS.find(x => x.id === id)
    setMantraId(t.mantras ? t.mantras[0] : 'om')
    setTarget(t.mantras && t.mantras[0] === 'waheguru' ? null : 108)
    setStep('mantra')
  }

  const pickMantra = m => {
    setMantraId(m.id)
    setOwn(null)
    if (m.goal !== undefined) setTarget(m.goal)
  }

  const finish = () => {
    let id = mantraId
    if (own && own.name.trim()) id = onSaveMantra({ name: own.name, text: own.text, goal: target }).id
    onFinish({ tradition, mantraId: id, target })
  }

  if (adopting) {
    return (
      <main className="screen welcome center-screen">
        <img src="/logo.svg" alt="" className="welcome-icon" />
        <p className="lead">Loading your account…</p>
      </main>
    )
  }

  if (step === 'hello') {
    return (
      <main className="screen welcome">
        <div className="welcome-hero">
          <img src="/logo.svg" alt="" className="welcome-icon" />
          <h1 className="welcome-title">Sumiran</h1>
          <p className="lead">Count your jaap with a tap or your bell — any mantra, any number. Your history is kept for you.</p>
        </div>
        <div className="welcome-actions">
          <button className="btn-primary wide" onClick={() => setStep('tradition')}>
            Get started
          </button>
          {syncEnabled && (
            <button className="btn-ghost wide" onClick={() => setStep('signin')}>
              I already have an account
            </button>
          )}
          {isAndroidWeb && (
            <a className="link-btn center-self" href={ANDROID_APK_URL} download>
              <Icon name="download" size={16} /> Download the Android app
            </a>
          )}
        </div>
      </main>
    )
  }

  if (step === 'signin') {
    return (
      <main className="screen welcome">
        <button className="icon-btn" onClick={() => setStep('hello')} aria-label="Back">
          <Icon name="back" />
        </button>
        <h1 className="welcome-h">Sign in</h1>
        <p className="lead">Your mantra, your count and your history continue from where you left off.</p>
        {account ? (
          <div className="card">
            <p className="ok-text">
              <Icon name="check" size={16} strokeWidth={2.5} /> Signed in as {account.email}
            </p>
            <p className="muted small">No saved mantra was found on this account yet. Let’s set one up.</p>
            <button className="btn-primary wide" onClick={() => setStep('tradition')}>
              Continue
            </button>
          </div>
        ) : (
          <AuthForm />
        )}
      </main>
    )
  }

  if (step === 'tradition') {
    return (
      <main className="screen welcome">
        <Steps at={1} />
        <h1 className="welcome-h">What do you follow?</h1>
        <p className="lead">We’ll show your mantras first. You can use any mantra later.</p>
        <div className="tradition-list">
          {TRADITIONS.map(t => (
            <button key={t.id} className={`radio-card ${tradition === t.id ? 'on' : ''}`} onClick={() => pickTradition(t.id)}>
              <span className="radio-dot" aria-hidden="true"></span>
              <span className="radio-body">
                <span className="radio-label">{t.label}</span>
              </span>
            </button>
          ))}
        </div>
      </main>
    )
  }

  if (step === 'mantra') {
    return (
      <main className="screen welcome">
        <button className="icon-btn" onClick={() => setStep('tradition')} aria-label="Back">
          <Icon name="back" />
        </button>
        <Steps at={2} />
        <h1 className="welcome-h">Choose your mantra</h1>
        <section className="section">
          {shown.map(m => (
            <button key={m.id} className={`radio-card ${!own && mantraId === m.id ? 'on' : ''}`} onClick={() => pickMantra(m)}>
              <span className="radio-dot" aria-hidden="true"></span>
              <span className="radio-body">
                <span className="radio-label">{m.name}</span>
                <span className="mantra-line">{m.text.split('\n')[0]}</span>
              </span>
            </button>
          ))}
          {own ? (
            <div className="card form">
              <label className="field">
                Mantra name
                <input value={own.name} onChange={e => setOwn({ ...own, name: e.target.value })} placeholder="e.g. Radhe Radhe" autoFocus />
              </label>
              <label className="field">
                Words (optional)
                <textarea rows={3} value={own.text} onChange={e => setOwn({ ...own, text: e.target.value })} placeholder="Type or paste your mantra" />
              </label>
            </div>
          ) : (
            <button className="dashed-btn" onClick={() => setOwn({ name: '', text: '' })}>
              <Icon name="plus" size={18} strokeWidth={2.5} /> My mantra is not here
            </button>
          )}
        </section>

        <section className="section">
          <h2 className="section-title">How many each time</h2>
          <div className="grid-4">
            {TARGETS.map(t => (
              <button key={t.label} className={`choice ${target === t.value ? 'on' : ''}`} aria-pressed={target === t.value} onClick={() => setTarget(t.value)}>
                <span className="choice-big">{t.label}</span>
                <span className="choice-sub">{t.sub}</span>
              </button>
            ))}
          </div>
          <p className="muted small">Any other number can be set later.</p>
        </section>

        <button
          className="btn-primary wide sticky-bottom"
          disabled={own ? !own.name.trim() : !mantraId}
          onClick={() => (syncEnabled && !account ? setStep('account') : finish())}
        >
          Continue
        </button>
      </main>
    )
  }

  // step === 'account'
  return (
    <main className="screen welcome">
      <button className="icon-btn" onClick={() => setStep('mantra')} aria-label="Back">
        <Icon name="back" />
      </button>
      <Steps at={3} />
      <h1 className="welcome-h">Keep your count safe</h1>
      <p className="lead">
        Sign in to keep your mantra, count and history on every phone. You can also do this later from settings.
      </p>
      {account ? (
        <button className="btn-primary wide" onClick={finish}>
          Start counting
        </button>
      ) : (
        <>
          <AuthForm submitLabel="Email me a code" onSignedIn={finish} />
          <button className="link-btn center-self" onClick={finish}>
            Skip — keep it on this phone only
          </button>
        </>
      )}
    </main>
  )
}

function Steps({ at }) {
  return (
    <div className="steps" aria-label={`Step ${at} of 3`}>
      {[1, 2, 3].map(i => (
        <span key={i} className={i <= at ? 'on' : ''}></span>
      ))}
    </div>
  )
}
