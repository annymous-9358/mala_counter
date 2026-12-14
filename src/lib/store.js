import { supabase, getUserId } from './supabase'

// Common mantras from several traditions. Each has the original script and a
// romanised line so anyone can read it. Users can add their own as well.
export const BUILTIN_MANTRAS = [
  { id: 'om', name: 'Om', text: 'ॐ\nOm', goal: 108 },
  {
    id: 'navkar-shwetambar',
    name: 'Navkar Mantra (Shwetambar)',
    text: 'नमो अरिहंताणं\nनमो सिद्धाणं\nनमो आयरियाणं\nनमो उवज्झायाणं\nनमो लोए सव्वसाहूणं\nएसो पंच नमुक्कारो\nसव्वपावप्पणासणो\nमंगलाणं च सव्वेसिं\nपढमं हवइ मंगलं',
    goal: 108,
  },
  {
    id: 'navkar',
    name: 'Namokar Mantra (Digambar)',
    text: 'णमो अरिहंताणं\nणमो सिद्धाणं\nणमो आयरियाणं\nणमो उवज्झायाणं\nणमो लोए सव्व साहूणं',
    goal: 108,
  },
  { id: 'om-namah-shivaya', name: 'Om Namah Shivaya', text: 'ॐ नमः शिवाय\nOm Namah Shivaya', goal: 108 },
  {
    id: 'hare-krishna',
    name: 'Hare Krishna Maha Mantra',
    text: 'हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे\nहरे राम हरे राम राम राम हरे हरे\nHare Krishna Hare Krishna Krishna Krishna Hare Hare\nHare Rama Hare Rama Rama Rama Hare Hare',
    goal: 108,
  },
  {
    id: 'gayatri',
    name: 'Gayatri Mantra',
    text: 'ॐ भूर्भुवः स्वः\nतत्सवितुर्वरेण्यं\nभर्गो देवस्य धीमहि\nधियो यो नः प्रचोदयात्',
    goal: 108,
  },
  { id: 'ram', name: 'Shri Ram Jai Ram', text: 'श्री राम जय राम जय जय राम\nShri Ram Jai Ram Jai Jai Ram', goal: 108 },
  { id: 'om-mani', name: 'Om Mani Padme Hum (Buddhist)', text: 'ॐ मणि पद्मे हूँ\nOm Mani Padme Hum', goal: 108 },
  { id: 'waheguru', name: 'Waheguru (Sikh)', text: 'ਵਾਹਿਗੁਰੂ\nWaheguru', goal: null },
].map(m => ({ ...m, builtin: true }))

export const BUILTIN_IMAGES = [
  { id: 'ghantakarna', url: '/ghantkarmahavir.jpg', name: 'Ghantakarna Mahavir', builtin: true },
]

// Shown on first visit so each person sees the mantras of their own tradition first
export const TRADITIONS = [
  { id: 'hindu', label: 'Hindu', mantras: ['om', 'om-namah-shivaya', 'hare-krishna', 'gayatri', 'ram'] },
  { id: 'jain-shwetambar', label: 'Jain — Shwetambar', mantras: ['navkar-shwetambar', 'navkar', 'om'] },
  { id: 'jain-digambar', label: 'Jain — Digambar', mantras: ['navkar', 'navkar-shwetambar', 'om'] },
  { id: 'sikh', label: 'Sikh', mantras: ['waheguru'] },
  { id: 'buddhist', label: 'Buddhist', mantras: ['om-mani', 'om'] },
  { id: 'other', label: 'Other / my own', mantras: null }, // null = show all
]

export const DEFAULT_SETTINGS = {
  target: 108, // number, or null for free count
  repeat: true,
  mantraId: 'om',
  imageId: null, // or an image id
  mode: 'tap', // tap | bell | both
  showMantra: true,
  tradition: null,
  onboarded: true, // false only for brand-new visitors (see App)
  bell: {
    template: null, // learned fingerprint of the user's bell
    strictness: 2, // 1 loose, 2 balanced, 3 strict
    cooldownMs: 1500,
    sensitivity: 5,
  },
}

const KEYS = {
  sessions: 'mala.sessions',
  mantras: 'mala.mantras',
  images: 'mala.images',
  settings: 'mala.settings',
  current: 'mala.current',
  pending: 'mala.pending',
  accountId: 'mala.accountId', // account this device's data belongs to
  profileAt: 'mala.profileAt', // when settings/progress last changed here
}

/** True when this browser has never used the app before. */
export function isFirstVisit() {
  try {
    return !localStorage.getItem(KEYS.settings) && !localStorage.getItem(KEYS.current)
  } catch {
    return true
  }
}

/** Remove everything this app stored on the device (used on sign-out). */
export function clearLocalData() {
  Object.values(KEYS).forEach(k => {
    try {
      localStorage.removeItem(k)
    } catch {
      // ignore
    }
  })
}

/**
 * Give this device's mantras, images and history fresh ids and queue them for
 * upload. Used when the device signs in to an account, so data saved before
 * signing in (possibly already uploaded under a temporary anonymous account)
 * is added to the real account without clashing with the old copies.
 */
export function rekeyLocalData() {
  const mantraIds = new Map()
  const imageIds = new Map()
  const mantras = load('mantras', []).map(m => {
    const id = newId()
    mantraIds.set(m.id, id)
    return { ...m, id }
  })
  const images = load('images', []).map(i => {
    const id = newId()
    imageIds.set(i.id, id)
    return { ...i, id }
  })
  const sessions = load('sessions', []).map(s => ({
    ...s,
    id: newId(),
    mantraId: mantraIds.get(s.mantraId) ?? s.mantraId,
    imageId: imageIds.get(s.imageId) ?? s.imageId,
  }))
  const settings = load('settings', null)
  if (settings) {
    save('settings', {
      ...settings,
      mantraId: mantraIds.get(settings.mantraId) ?? settings.mantraId,
      imageId: imageIds.get(settings.imageId) ?? settings.imageId,
    })
  }
  save('mantras', mantras)
  save('images', images)
  save('sessions', sessions)
  save('pending', [
    ...mantras.map(m => ({ type: 'mantra', data: m })),
    ...images.map(i => ({ type: 'image', id: i.id })),
    ...sessions.map(s => ({ type: 'session', data: s })),
  ])
}

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(KEYS[key])
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(KEYS[key], JSON.stringify(value))
    return true
  } catch (err) {
    console.warn('Could not save', key, err)
    return false
  }
}

export function elapsedOf(timer, now = Date.now()) {
  return timer.elapsed + (timer.startedAt ? Math.max(0, now - timer.startedAt) : 0)
}

export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2)
}

/** Carry over the count from the first version of the app (stored under its old keys), once. */
export function migrateLegacy() {
  try {
    if (localStorage.getItem(KEYS.current)) return
    const oldCount = parseInt(localStorage.getItem('jainMalaCount') || '0', 10)
    const oldTimer = JSON.parse(localStorage.getItem('jainMalaTimer') || 'null')
    if (oldCount > 0 || oldTimer?.elapsed) {
      save('current', {
        count: oldCount || 0,
        malaNo: 1,
        timer: { elapsed: oldTimer?.elapsed || 0, startedAt: null },
        startedAt: null,
      })
    }
  } catch {
    // nothing to migrate
  }
}

/** Shrink a picked photo so it fits comfortably on the device and uploads fast. */
export function resizeImage(file, maxSide = 720) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the image'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('This file is not a supported image'))
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

// ---------------------------------------------------------------------------
// Supabase sync. Every change is queued locally and pushed when possible, so
// nothing is lost when offline or when Supabase is not configured yet.
// ---------------------------------------------------------------------------

export const syncEnabled = Boolean(supabase)

export function queue(op) {
  const pending = load('pending', [])
  pending.push(op)
  save('pending', pending)
}

function sessionRow(s) {
  return {
    id: s.id,
    mantra_id: s.mantraId,
    mantra_name: s.mantraName,
    image_id: s.imageId,
    target: s.target,
    count: s.count,
    duration_ms: Math.round(s.durationMs),
    mode: s.mode,
    started_at: new Date(s.startedAt).toISOString(),
    ended_at: new Date(s.endedAt).toISOString(),
  }
}

function sessionFromRow(r) {
  return {
    id: r.id,
    mantraId: r.mantra_id,
    mantraName: r.mantra_name,
    imageId: r.image_id,
    target: r.target,
    count: r.count,
    durationMs: Number(r.duration_ms),
    mode: r.mode,
    startedAt: Date.parse(r.started_at),
    endedAt: Date.parse(r.ended_at),
  }
}

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl)
  return res.blob()
}

async function runOp(op, userId) {
  switch (op.type) {
    case 'session': {
      const { error } = await supabase.from('sessions').upsert(sessionRow(op.data))
      if (error) throw error
      return null
    }
    case 'sessionDelete': {
      const { error } = await supabase.from('sessions').delete().eq('id', op.id)
      if (error) throw error
      return null
    }
    case 'mantra': {
      const m = op.data
      const { error } = await supabase
        .from('mantras')
        .upsert({ id: m.id, name: m.name, text: m.text, goal: m.goal, updated_at: new Date().toISOString() })
      if (error) throw error
      return null
    }
    case 'mantraDelete': {
      const { error } = await supabase.from('mantras').delete().eq('id', op.id)
      if (error) throw error
      return null
    }
    case 'image': {
      const local = load('images', []).find(i => i.id === op.id)
      if (!local) return null // deleted before upload
      if (!local.url.startsWith('data:')) {
        // Already stored online (e.g. moved from an earlier account): just record it
        const { error } = await supabase.from('images').upsert({ id: local.id, path: local.path || '', url: local.url })
        if (error) throw error
        return null
      }
      const path = `${userId}/${local.id}.jpg`
      const blob = await dataUrlToBlob(local.url)
      const up = await supabase.storage
        .from('mala-images')
        .upload(path, blob, { contentType: 'image/jpeg', upsert: true })
      if (up.error) throw up.error
      const url = supabase.storage.from('mala-images').getPublicUrl(path).data.publicUrl
      const { error } = await supabase.from('images').upsert({ id: local.id, path, url })
      if (error) throw error
      save('images', load('images', []).map(i => (i.id === local.id ? { ...i, path } : i)))
      return { imageUploaded: { id: local.id, remoteUrl: url } }
    }
    case 'imageDelete': {
      const path = op.path || `${userId}/${op.id}.jpg`
      await supabase.storage.from('mala-images').remove([path])
      const { error } = await supabase.from('images').delete().eq('id', op.id)
      if (error) throw error
      return null
    }
    default:
      return null
  }
}

let flushing = null

/** Push queued changes. Resolves to a list of side results (e.g. uploaded image urls). */
export function flushPending() {
  if (!supabase) return Promise.resolve([])
  if (flushing) return flushing
  flushing = (async () => {
    const results = []
    let firstError = null
    try {
      const userId = await getUserId()
      // Send each queued change once per flush. A change that fails stays in
      // the queue for the next try, but no longer blocks the ones after it.
      const ops = load('pending', [])
      const failed = new Set()
      for (const op of ops) {
        try {
          const result = await runOp(op, userId)
          if (result) results.push(result)
        } catch (err) {
          console.warn('Could not sync change', op.type, err)
          failed.add(op)
          firstError ??= err
        }
      }
      // Keep the failed ones plus anything queued while we were sending
      const queuedMeanwhile = load('pending', []).slice(ops.length)
      save('pending', [...ops.filter(op => failed.has(op)), ...queuedMeanwhile])
    } finally {
      flushing = null
    }
    if (firstError) throw firstError
    return results
  })()
  return flushing
}

/** Download everything this user has in Supabase. */
export async function pullRemote() {
  if (!supabase) return null
  await getUserId()
  const [s, m, i] = await Promise.all([
    supabase.from('sessions').select('*').order('ended_at', { ascending: false }).limit(2000),
    supabase.from('mantras').select('*'),
    supabase.from('images').select('*'),
  ])
  if (s.error) throw s.error
  if (m.error) throw m.error
  if (i.error) throw i.error
  return {
    sessions: s.data.map(sessionFromRow),
    mantras: m.data.map(r => ({ id: r.id, name: r.name, text: r.text, goal: r.goal })),
    images: i.data.map(r => ({ id: r.id, url: r.url, path: r.path })),
  }
}

// ---- Profile: the chosen mantra, settings and the mala in progress ---------

export async function pullProfile() {
  if (!supabase) return null
  const userId = await getUserId()
  const { data, error } = await supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw error
  if (!data) return null
  return { settings: data.settings, current: data.current, updatedAt: Date.parse(data.updated_at) }
}

export async function pushProfile({ settings, current, updatedAt }) {
  if (!supabase) return
  const userId = await getUserId()
  const { error } = await supabase.from('profiles').upsert({
    user_id: userId,
    settings,
    current,
    updated_at: new Date(updatedAt).toISOString(),
  })
  if (error) throw error
}

export function getAccountId() {
  try {
    return localStorage.getItem(KEYS.accountId)
  } catch {
    return null
  }
}

export function setAccountId(id) {
  try {
    localStorage.setItem(KEYS.accountId, id)
  } catch {
    // ignore
  }
}

export function getProfileAt() {
  return Number(load('profileAt', 0)) || 0
}

export function setProfileAt(ts) {
  save('profileAt', ts)
}
