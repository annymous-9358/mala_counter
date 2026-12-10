import { syncEnabled } from '../lib/store'
import AuthForm from './AuthForm'
import { Header, Icon, SyncBadge } from './ui'

export default function Account({ go, syncStatus, account, adopting, onSignOut }) {
  return (
    <main className="screen">
      <Header title="Account" onBack={() => go('setup')} right={<SyncBadge status={syncStatus} />} />

      {!syncEnabled ? (
        <p className="lead">Accounts are not set up for this app yet. Everything is saved on this phone.</p>
      ) : account ? (
        <>
          <section className="card">
            <span className="eyebrow">Signed in as</span>
            <span className="account-email">{account.email}</span>
            <p className="muted small">
              {adopting
                ? 'Adding this phone’s malas to your account…'
                : 'Your mantra, settings, the mala in progress and your history are saved to this account. Sign in with the same email on any phone or website to continue there.'}
            </p>
          </section>
          <button
            className="btn-ghost wide"
            onClick={() => {
              if (window.confirm('Sign out? Your data stays in your account and is removed from this phone.')) onSignOut()
            }}
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          <p className="lead">
            Sign in to keep your mantra, count and history safe and use them on any phone. What you counted on this
            phone so far is added to your account.
          </p>
          <section className="card">
            <AuthForm submitLabel="Email me a code" />
          </section>
          <p className="muted small">
            <Icon name="cloud" size={14} /> Without an account, your data is kept on this phone only.
          </p>
        </>
      )}
    </main>
  )
}
