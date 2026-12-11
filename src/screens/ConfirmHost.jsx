import { useEffect, useRef, useState } from 'react'
import { onConfirmRequest } from '../lib/confirm'

/** Renders the dialogs requested with confirmDialog(). Mount once in App. */
export default function ConfirmHost() {
  const [req, setReq] = useState(null)
  const cancelRef = useRef(null)

  useEffect(() => onConfirmRequest(r => setReq(r)), [])

  useEffect(() => {
    if (!req) return
    cancelRef.current?.focus()
    const onKey = e => e.key === 'Escape' && close(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!req) return null

  function close(answer) {
    req.resolve(answer)
    setReq(null)
  }

  return (
    <div className="overlay confirm-overlay" onClick={() => close(false)}>
      <div
        className="dialog confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={req.message ? 'confirm-message' : undefined}
        onClick={e => e.stopPropagation()}
      >
        <h2 id="confirm-title" className="confirm-title">
          {req.title}
        </h2>
        {req.message && (
          <p id="confirm-message" className="muted confirm-message">
            {req.message}
          </p>
        )}
        <div className="actions confirm-actions">
          <button ref={cancelRef} className="btn-ghost" onClick={() => close(false)}>
            {req.cancelLabel || 'Cancel'}
          </button>
          <button className={req.danger ? 'btn-danger' : 'btn-primary'} onClick={() => close(true)}>
            {req.confirmLabel || 'OK'}
          </button>
        </div>
      </div>
    </div>
  )
}
