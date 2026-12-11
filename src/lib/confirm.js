// App-styled confirmation dialogs (instead of the browser's grey window.confirm).
// Usage: if (await confirmDialog({ title, message, confirmLabel, danger })) { ... }

let listener = null

export function onConfirmRequest(fn) {
  listener = fn
  return () => {
    if (listener === fn) listener = null
  }
}

export function confirmDialog(options) {
  if (!listener) return Promise.resolve(window.confirm(options.message || options.title))
  return new Promise(resolve => listener({ ...options, resolve }))
}
