import { Capacitor } from '@capacitor/core'

/** True inside the installed Android/iOS app, false in a browser. */
export const isNativeApp = Capacitor.isNativePlatform()

/** True for Android phones using the website (they can install the app instead). */
export const isAndroidWeb = !isNativeApp && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)

/** The latest Android app, published on the Cloudflare site by the deploy workflow (also used from other hosts). */
export const ANDROID_APK_URL = 'https://sumiran-bqx.pages.dev/Sumiran.apk'
