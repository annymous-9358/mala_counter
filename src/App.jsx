import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import {
  BUILTIN_IMAGES,
  BUILTIN_MANTRAS,
  DEFAULT_SETTINGS,
  clearLocalData,
  elapsedOf,
  flushPending,
  getAccountId,
  getProfileAt,
  isFirstVisit,
  load,
  migrateLegacy,
  newId,
  pullProfile,
  pullRemote,
  pushProfile,
  queue,
  rekeyLocalData,
  resizeImage,
  save,
  setAccountId,
  setProfileAt,
  syncEnabled,
} from './lib/store'
import { supabase, signOut as authSignOut } from './lib/supabase'
import { isNativeApp } from './lib/platform'
import { App as NativeApp } from '@capacitor/app'
import { useBellDetector } from './useBellDetector'
import Counter from './screens/Counter'
import Setup from './screens/Setup'
import History from './screens/History'
import Mantras from './screens/Mantras'
import BellTraining from './screens/BellTraining'
import Welcome from './screens/Welcome'
import Account from './screens/Account'
import ConfirmHost from './screens/ConfirmHost'

const FIRST_VISIT = isFirstVisit()
migrateLegacy()

const EMPTY_CURRENT = { count: 0, malaNo: 1, timer: { elapsed: 0, startedAt: null }, startedAt: null }

function usePersisted(key, fallback) {
  const [value, setValue] = useState(() => load(key, fallback))
  useEffect(() => {
    save(key, value)
  }, [key, value])
  return [value, setValue]
}

function vibrate(pattern) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // not supported
  }
}

function App() {
  const [screen, setScreen] = useState('counter')
  const [settings, setSettings] = usePersisted('settings', { ...DEFAULT_SETTINGS, onboarded: !FIRST_VISIT })
  const [userMantras, setUserMantras] = usePersisted('mantras', [])
  const [userImages, setUserImages] = usePersisted('images', [])
  const [sessions, setSessions] = usePersisted('sessions', [])
  const [current, setCurrent] = usePersisted('current', EMPTY_CURRENT)
  const [completed, setCompleted] = useState(null) // session just finished (non-repeat mode)
  const [toast, setToast] = useState(null)
  const [syncStatus, setSyncStatus] = useState(syncEnabled ? 'syncing' : 'off')
  const [authUser, setAuthUser] = useState(null) // signed-in Supabase user (may be anonymous)

  const cfg = { ...DEFAULT_SETTINGS, ...settings, bell: { ...DEFAULT_SETTINGS.bell, ...settings.bell } }
  const mantras = useMemo(() => [...BUILTIN_MANTRAS, ...userMantras], [userMantras])
  const images = useMemo(() => [...BUILTIN_IMAGES, ...userImages], [userImages])
  const mantra = mantras.find(m => m.id === cfg.mantraId) || mantras[0]
  // Each person sees only the mantras they chose (built-in ones they added,
  // plus their own). Older settings without a list start with the current one.
  const myBuiltinIds = useMemo(() => {
    const ids = Array.isArray(cfg.myMantras) ? cfg.myMantras : []
    const current = BUILTIN_MANTRAS.some(m => m.id === cfg.mantraId) ? [cfg.mantraId] : []
    return [...new Set([...ids, ...current])]
  }, [cfg.myMantras, cfg.mantraId])
  const myMantras = useMemo(
    () => [
      ...myBuiltinIds.map(id => BUILTIN_MANTRAS.find(m => m.id === id)).filter(Boolean),
      ...userMantras,
    ],
    [myBuiltinIds, userMantras]
  )
  const libraryMantras = useMemo(() => BUILTIN_MANTRAS.filter(m => !myBuiltinIds.includes(m.id)), [myBuiltinIds])
  const updateSettings = useCallback(patch => setSettings(s => ({ ...s, ...patch })), [setSettings])
  // Each mantra has its own image. Older settings had one image for everything:
  // that becomes the image of the mantra that was selected then.
  const mantraImages = useMemo(
    () => cfg.mantraImages ?? (cfg.imageId ? { [cfg.mantraId]: cfg.imageId } : {}),
    [cfg.mantraImages, cfg.imageId, cfg.mantraId]
  )
  const imageOf = useCallback(id => images.find(i => i.id === mantraImages[id]) || null, [images, mantraImages])
  const image = imageOf(mantra.id)
  useEffect(() => {
    // one-time conversion of the old single image into a per-mantra image
    if (cfg.mantraImages === undefined && cfg.imageId) {
      updateSettings({ mantraImages: { [cfg.mantraId]: cfg.imageId }, imageId: null })
    }
  }, [cfg.mantraImages, cfg.imageId, cfg.mantraId, updateSettings])
  const setMantraImage = useCallback(
    imageId => updateSettings({ mantraImages: { ...mantraImages, [mantra.id]: imageId }, imageId: null }),
    [mantraImages, mantra.id, updateSettings]
  )

  const updateBell = useCallback(
    patch => setSettings(s => ({ ...s, bell: { ...DEFAULT_SETTINGS.bell, ...s.bell, ...patch } })),
    [setSettings]
  )

  const showToast = useCallback(text => {
    setToast({ text, at: Date.now() })
  }, [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(id)
  }, [toast])

  // ---- Account ----------------------------------------------------------------
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setAuthUser(data.session?.user ?? null))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  const account = authUser && !authUser.is_anonymous ? authUser : null

  // ---- Sync with Supabase ------------------------------------------------
  const sync = useCallback(async () => {
    if (!syncEnabled) return
    if (!navigator.onLine) {
      setSyncStatus('offline')
      return
    }
    setSyncStatus('syncing')
    try {
      await flushPending()
      const remote = await pullRemote()
      if (remote) {
        setSessions(local => {
          const byId = new Map(local.map(s => [s.id, s]))
          remote.sessions.forEach(s => byId.has(s.id) || byId.set(s.id, s))
          return [...byId.values()].sort((a, b) => b.endedAt - a.endedAt)
        })
        setUserMantras(local => {
          const byId = new Map(local.map(m => [m.id, m]))
          remote.mantras.forEach(m => byId.has(m.id) || byId.set(m.id, m))
          return [...byId.values()]
        })
        setUserImages(local => {
          const byId = new Map(local.map(i => [i.id, i]))
          remote.images.forEach(i => byId.has(i.id) || byId.set(i.id, i))
          return [...byId.values()]
        })
      }
      setSyncStatus('synced')
    } catch (err) {
      console.warn('Sync failed', err)
      setSyncStatus('error')
    }
  }, [setSessions, setUserMantras, setUserImages])

  const pushChange = useCallback(
    op => {
      queue(op)
      if (!syncEnabled || !navigator.onLine) {
        if (syncEnabled) setSyncStatus('offline')
        return
      }
      setSyncStatus('syncing')
      flushPending()
        .then(() => setSyncStatus('synced'))
        .catch(err => {
          console.warn('Sync failed', err)
          setSyncStatus('error')
        })
    },
    []
  )

  // ---- Profile sync: mantra choice, settings and the mala in progress -------
  // Last change wins: whichever device changed them most recently.
  const profileReady = useRef(false)
  const applyingRemote = useRef(false)

  const applyRemoteProfile = useCallback(
    remote => {
      applyingRemote.current = true
      if (remote.settings && Object.keys(remote.settings).length) {
        setSettings({ ...remote.settings, onboarded: true })
      }
      if (remote.current && typeof remote.current.count === 'number') setCurrent(remote.current)
      setProfileAt(remote.updatedAt)
    },
    [setSettings, setCurrent]
  )

  const pullProfileIfNewer = useCallback(async () => {
    if (!syncEnabled || !navigator.onLine) return
    try {
      const remote = await pullProfile()
      if (remote && remote.updatedAt > getProfileAt()) applyRemoteProfile(remote)
    } catch (err) {
      console.warn('Could not load profile', err)
    } finally {
      profileReady.current = true
    }
  }, [applyRemoteProfile])

  useEffect(() => {
    const refresh = async () => {
      await pullProfileIfNewer()
      await sync()
    }
    refresh()
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [sync, pullProfileIfNewer])

  // Push local changes to settings / progress (a moment after they happen)
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (applyingRemote.current) {
      applyingRemote.current = false
      return
    }
    if (!syncEnabled || settings.onboarded === false) return
    setProfileAt(Date.now())
    if (!profileReady.current) return
    const id = setTimeout(() => {
      pushProfile({ settings, current, updatedAt: getProfileAt() }).catch(err =>
        console.warn('Could not save profile', err)
      )
    }, 1500)
    return () => clearTimeout(id)
  }, [settings, current])

  // When this device signs in to an account for the first time, add what was
  // saved here to the account, then load the account's mantra and progress.
  const [adopting, setAdopting] = useState(false)
  useEffect(() => {
    if (!account || getAccountId() === account.id) return
    let cancelled = false
    ;(async () => {
      setAdopting(true)
      try {
        rekeyLocalData()
        setSessions(load('sessions', []))
        setUserMantras(load('mantras', []))
        setUserImages(load('images', []))
        setSettings(s => ({ ...s, ...load('settings', {}) }))
        setAccountId(account.id)
        const localCurrent = load('current', null)
        const remote = await pullProfile().catch(() => null)
        if (cancelled) return
        if (remote) {
          applyRemoteProfile(remote)
          // Don't lose a mala in progress on this device when the account has none (or fewer)
          if (localCurrent?.count > (remote.current?.count ?? 0)) {
            setCurrent(localCurrent)
            const updatedAt = Date.now()
            setProfileAt(updatedAt)
            await pushProfile({ settings: { ...remote.settings, onboarded: true }, current: localCurrent, updatedAt }).catch(() => {})
          }
        }
        profileReady.current = true
        await sync()
        if (!remote) {
          const local = { settings: load('settings', {}), current: load('current', {}), updatedAt: Date.now() }
          if (local.settings.onboarded !== false) await pushProfile(local).catch(() => {})
        }
      } finally {
        if (!cancelled) setAdopting(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [account, sync, applyRemoteProfile, setSessions, setUserMantras, setUserImages, setSettings, setCurrent])

  const signOut = useCallback(async () => {
    try {
      await flushPending()
    } catch {
      // whatever is not uploaded stays only on this device, which we are clearing; warn below
    }
    await authSignOut()
    clearLocalData()
    window.location.reload()
  }, [])

  // ---- Counting -----------------------------------------------------------
  const currentRef = useRef(current)
  useEffect(() => {
    currentRef.current = current
  }, [current])

  const recordSession = useCallback(
    (cur, endedAt = Date.now()) => {
      const session = {
        id: newId(),
        mantraId: mantra.id,
        mantraName: mantra.name,
        imageId: image?.id ?? null,
        target: cfg.target,
        count: cur.count,
        durationMs: elapsedOf(cur.timer, endedAt),
        mode: cfg.mode,
        startedAt: cur.startedAt ?? endedAt,
        endedAt,
      }
      setSessions(list => [session, ...list])
      pushChange({ type: 'session', data: session })
      return session
    },
    [mantra, image, cfg.target, cfg.mode, setSessions, pushChange]
  )

  const increment = useCallback(() => {
    const cur = currentRef.current
    const target = cfg.target
    if (completed) return
    if (target && cur.count >= target) return
    const now = Date.now()
    const count = cur.count + 1
    let next = {
      ...cur,
      count,
      startedAt: cur.startedAt ?? now,
      timer: cur.timer.startedAt ? cur.timer : { ...cur.timer, startedAt: now },
    }
    if (target && count >= target) {
      const done = recordSession(next, now)
      vibrate([60, 80, 60, 80, 160])
      if (cfg.repeat) {
        next = { ...EMPTY_CURRENT, malaNo: cur.malaNo + 1 }
        showToast(`Mala complete · ${count} saved`)
      } else {
        next = { ...next, timer: { elapsed: elapsedOf(next.timer, now), startedAt: null } }
        setCompleted(done)
      }
    } else {
      vibrate(12)
    }
    currentRef.current = next
    setCurrent(next)
  }, [cfg.target, cfg.repeat, completed, recordSession, setCurrent, showToast])

  const undo = useCallback(() => {
    setCurrent(cur => ({ ...cur, count: Math.max(0, cur.count - 1) }))
  }, [setCurrent])

  const toggleTimer = useCallback(() => {
    setCurrent(cur => {
      const t = cur.timer
      return t.startedAt
        ? { ...cur, timer: { elapsed: elapsedOf(t), startedAt: null } }
        : { ...cur, timer: { ...t, startedAt: Date.now() }, startedAt: cur.startedAt ?? Date.now() }
    })
  }, [setCurrent])

  const reset = useCallback(() => {
    setCompleted(null)
    setCurrent(cur => ({ ...EMPTY_CURRENT, malaNo: cur.malaNo }))
  }, [setCurrent])

  const saveNow = useCallback(() => {
    const cur = currentRef.current
    if (cur.count === 0) return
    recordSession(cur)
    setCurrent({ ...EMPTY_CURRENT, malaNo: cur.malaNo + 1 })
    showToast('Saved to history')
  }, [recordSession, setCurrent, showToast])

  const startNext = useCallback(() => {
    setCompleted(null)
    setCurrent(cur => ({ ...EMPTY_CURRENT, malaNo: cur.malaNo + 1 }))
  }, [setCurrent])

  const startNewJaap = useCallback(() => {
    setCompleted(null)
    setCurrent(cur => (cur.count > 0 ? cur : { ...EMPTY_CURRENT }))
    setScreen('counter')
  }, [setCurrent])

  const finishOnboarding = useCallback(
    ({ tradition, mantraId, target }) => {
      const myMantras = BUILTIN_MANTRAS.some(m => m.id === mantraId) ? [mantraId] : []
      setSettings(s => ({ ...s, tradition, mantraId, target, myMantras, onboarded: true }))
      setScreen('counter')
    },
    [setSettings]
  )

  const addManualSession = useCallback(
    ({ mantraId, count, target, endedAt, durationMs }) => {
      const m = mantras.find(x => x.id === mantraId) || mantra
      const session = {
        id: newId(),
        mantraId: m.id,
        mantraName: m.name,
        imageId: null,
        target,
        count,
        durationMs,
        mode: 'manual',
        startedAt: endedAt - durationMs,
        endedAt,
      }
      setSessions(list => [session, ...list].sort((a, b) => b.endedAt - a.endedAt))
      pushChange({ type: 'session', data: session })
    },
    [mantras, mantra, setSessions, pushChange]
  )

  // ---- Bell ---------------------------------------------------------------
  const bellUsed = cfg.mode === 'bell' || cfg.mode === 'both'
  const trainingSink = useRef(null)
  const bell = useBellDetector({
    template: cfg.bell.template,
    strictness: cfg.bell.strictness,
    cooldownMs: cfg.bell.cooldownMs,
    sensitivity: cfg.bell.sensitivity,
    onBell: () => {
      if (screen === 'counter') increment()
    },
    onSample: fp => trainingSink.current?.(fp),
  })
  const { listening: bellListening, stop: stopBell, start: startBell } = bell

  // Stop listening when leaving bell mode, and when a non-repeating jaap is done
  useEffect(() => {
    if (bellListening === 'detect' && (!bellUsed || completed)) stopBell()
  }, [bellListening, bellUsed, completed, stopBell])

  // ---- Mantras & images ----------------------------------------------------
  const saveMantra = useCallback(
    m => {
      const data = { id: m.id || newId(), name: m.name.trim(), text: m.text, goal: m.goal ?? null }
      setUserMantras(list => {
        const exists = list.some(x => x.id === data.id)
        return exists ? list.map(x => (x.id === data.id ? data : x)) : [...list, data]
      })
      pushChange({ type: 'mantra', data })
      return data
    },
    [setUserMantras, pushChange]
  )

  const deleteMantra = useCallback(
    id => {
      setUserMantras(list => list.filter(m => m.id !== id))
      if (cfg.mantraId === id) updateSettings({ mantraId: BUILTIN_MANTRAS[0].id })
      pushChange({ type: 'mantraDelete', id })
    },
    [setUserMantras, cfg.mantraId, updateSettings, pushChange]
  )

  const addImage = useCallback(
    async file => {
      const url = await resizeImage(file)
      const img = { id: newId(), url }
      const ok = save('images', [...userImages, img])
      if (!ok) throw new Error('Not enough space on this device for another image. Delete one first.')
      setUserImages(list => [...list, img])
      setMantraImage(img.id)
      pushChange({ type: 'image', id: img.id })
      return img
    },
    [userImages, setUserImages, setMantraImage, pushChange]
  )

  const deleteImage = useCallback(
    id => {
      const img = userImages.find(i => i.id === id)
      setUserImages(list => list.filter(i => i.id !== id))
      const cleaned = Object.fromEntries(Object.entries(mantraImages).filter(([, v]) => v !== id))
      updateSettings({ mantraImages: cleaned, imageId: null })
      pushChange({ type: 'imageDelete', id, path: img?.path })
    },
    [userImages, setUserImages, mantraImages, updateSettings, pushChange]
  )

  const deleteSession = useCallback(
    id => {
      setSessions(list => list.filter(s => s.id !== id))
      pushChange({ type: 'sessionDelete', id })
    },
    [setSessions, pushChange]
  )

  const go = useCallback(
    name => {
      if (bellListening === 'train' && name !== 'bell') stopBell()
      setScreen(name)
      window.scrollTo(0, 0)
    },
    [bellListening, stopBell]
  )

  // Android back button: go back to the counter, and leave the app from there
  const screenRef = useRef(screen)
  useEffect(() => {
    screenRef.current = screen
  }, [screen])
  useEffect(() => {
    if (!isNativeApp) return
    const sub = NativeApp.addListener('backButton', () => {
      if (screenRef.current === 'counter' || cfg.onboarded === false) NativeApp.minimizeApp()
      else go('counter')
    })
    return () => {
      sub.then(h => h.remove())
    }
  }, [go, cfg.onboarded])

  const common = { go, syncStatus }

  if (cfg.onboarded === false) {
    return (
      <div className="app">
        <Welcome mantras={mantras} account={account} adopting={adopting} onSaveMantra={saveMantra} onFinish={finishOnboarding} />
      </div>
    )
  }

  return (
    <div className="app">
      {screen === 'counter' && (
        <Counter
          {...common}
          current={current}
          settings={cfg}
          mantra={mantra}
          image={image}
          sessions={sessions}
          completed={completed}
          onTap={increment}
          onUndo={undo}
          onReset={reset}
          onSave={saveNow}
          onStartNext={startNext}
          onToggleTimer={toggleTimer}
          onModeChange={mode => updateSettings({ mode })}
          bell={bell}
          onStartBell={() => startBell('detect')}
        />
      )}
      {screen === 'setup' && (
        <Setup
          {...common}
          settings={cfg}
          mantra={mantra}
          image={image}
          current={current}
          account={account}
          onChange={updateSettings}
          onStart={startNewJaap}
        />
      )}
      {screen === 'history' && (
        <History
          {...common}
          sessions={sessions}
          images={images}
          mantras={myMantras}
          currentMantraId={mantra.id}
          onDelete={deleteSession}
          onAdd={addManualSession}
        />
      )}
      {screen === 'mantras' && (
        <Mantras
          {...common}
          settings={cfg}
          mantras={myMantras}
          library={libraryMantras}
          onAddToList={id => updateSettings({ myMantras: [...myBuiltinIds.filter(x => x !== id), id] })}
          onRemoveFromList={id => updateSettings({ myMantras: myBuiltinIds.filter(x => x !== id) })}
          images={images}
          currentImageId={image?.id ?? null}
          onPickImage={setMantraImage}
          imageOf={imageOf}
          onChange={updateSettings}
          onSaveMantra={saveMantra}
          onDeleteMantra={deleteMantra}
          onAddImage={addImage}
          onDeleteImage={deleteImage}
        />
      )}
      {screen === 'bell' && (
        <BellTraining
          {...common}
          settings={cfg.bell}
          onChange={updateBell}
          bell={bell}
          sinkRef={trainingSink}
        />
      )}
      {screen === 'account' && (
        <Account {...common} account={account} adopting={adopting} onSignOut={signOut} />
      )}
      <ConfirmHost />
      {toast && (
        <div className="toast" role="status" key={toast.at}>
          {toast.text}
        </div>
      )}
    </div>
  )
}

export default App
