import { createClient } from '@supabase/supabase-js'
import { isNativeApp } from './platform'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// The app works fully offline (data saved on the device). When these two
// variables are set, history, mantras, images and settings are also synced.
export const supabase = url && anonKey ? createClient(url, anonKey) : null

// "Continue with Google" is shown only when Google sign-in is enabled in Supabase
// (and not in the installed app, where the web sign-in page cannot return to the app)
export const googleEnabled = import.meta.env.VITE_AUTH_GOOGLE === 'true' && !isNativeApp

let anonPromise = null

/**
 * Returns the current user's id. Visitors who have not signed in get a private
 * anonymous account so their data is still backed up.
 */
export async function getUserId() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  if (data.session?.user) return data.session.user.id
  if (!anonPromise) {
    anonPromise = supabase.auth
      .signInAnonymously()
      .then(({ data: d, error }) => {
        if (error) throw error
        return d.user.id
      })
      .finally(() => {
        anonPromise = null
      })
  }
  return anonPromise
}

/** Email a one-time sign-in code (the email also contains a sign-in link). */
export async function sendLoginCode(email) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    // In the installed app people type the code; the link in the email opens the website.
    options: { shouldCreateUser: true, ...(isNativeApp ? {} : { emailRedirectTo: window.location.origin }) },
  })
  if (error) throw error
}

export async function verifyLoginCode(email, code) {
  const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
  if (error) throw error
  return data.user
}

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  if (error) throw error
}

export async function signOut() {
  await supabase.auth.signOut()
}

/** Turn Supabase auth errors into short, friendly messages. */
export function authErrorMessage(err) {
  const msg = (err?.message || '').toLowerCase()
  if (msg.includes('rate limit') || err?.status === 429)
    return 'Too many emails were sent. Please wait a few minutes and try again.'
  if (msg.includes('expired') || msg.includes('invalid') || msg.includes('otp'))
    return 'That code is wrong or has expired. Check the email or send a new code.'
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider'))
    return 'This sign-in method is not turned on yet.'
  if (msg.includes('signups not allowed')) return 'New sign-ups are turned off for this app.'
  if (msg.includes('fetch') || msg.includes('network')) return 'No internet connection. Try again when you are online.'
  return err?.message || 'Something went wrong. Please try again.'
}
