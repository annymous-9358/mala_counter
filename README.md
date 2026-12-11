# Sumiran — Mala & Jaap Counter

A mobile-first mala and jaap counter for every tradition. It can be installed to the phone's home screen
(browser menu → *Add to Home screen* / *Install app*).

- **Any count** – 108, 54, 27, 1008, a custom number, or no limit. Optionally repeats malas automatically.
- **Tap or bell (danka) counting** – teach the app your own bell (3 rings) and it counts only sounds that
  match it; claps, voices and other bells are ignored. Strictness, loudness and minimum gap are adjustable.
- **Mantras** – Om, Navkar (Shwetambar, 9 lines), Namokar (Digambar), Om Namah Shivaya, Hare Krishna, Gayatri, Shri Ram, Om Mani Padme Hum and
  Waheguru built in; add, edit and delete your own. The mantra shows while you count.
- **Images** – choose the built-in image, upload your own photos, or show none.
- **History** – every completed or saved mala with time, duration, mantra and counting mode, plus a
  7-day chart, weekly totals and a daily streak.
- **Timer** – starts with the first bead, can be paused.
- **First-visit setup** – choose your tradition (Hindu, Jain, Sikh, Buddhist or other), your mantra and
  count, then optionally sign in.
- **Accounts** – sign in with an emailed 6-digit code (no password). Mantra, settings, the mala in progress
  and history continue on every phone and website where you sign in. Malas counted before signing in are
  added to the account.
- **Add a past jaap** – record malas counted elsewhere (a physical mala, another device) in History.

Everything is saved on the device. When Supabase is configured, history, mantras and images are also
synced to the cloud (changes made offline are queued and uploaded later).

## Development

```bash
npm install
npm run dev
```

## Deploying on Cloudflare Pages

The live site is the Cloudflare Pages project **sumiran** (https://sumiran-bqx.pages.dev).
`.github/workflows/deploy-cloudflare.yml` builds and uploads it on every push to `main`
(it can also be run by hand from the GitHub **Actions** tab).

It needs one repository secret: **Settings → Secrets and variables → Actions → New repository secret**,
name `CLOUDFLARE_API_TOKEN`, value a Cloudflare API token with the permission
*Account → Cloudflare Pages → Edit*.

The Supabase settings are in `.env.production`, so no other variables are needed. `public/_headers` sets
caching. Netlify still works too (`netlify.toml`).

## Android app

`android/` is a [Capacitor](https://capacitorjs.com) project that wraps the same web app (app id
`app.sumiran.counter`). The deploy workflow builds a release APK on every push to `main` and publishes it
at **/Sumiran.apk** on the website (Android visitors see a *Get the Android app* link), and as a build
artifact on the workflow run.

Signing: add the repository secrets `ANDROID_KEYSTORE_BASE64` (the keystore file, base64) and
`ANDROID_KEYSTORE_PASSWORD`. Every release must be signed with the same key, or phones cannot install
updates over the old app — keep a backup of the keystore. Without these secrets the APK is signed with a
temporary debug key (fine for testing only).

Local build (needs Node 24, JDK 21 and the Android SDK):

```bash
npm run build && npx cap sync android && cd android && ./gradlew assembleRelease
```

Icons and splash screens are generated from `assets/` with `npx @capacitor/assets generate --android`.

An iPhone app needs a Mac and an Apple Developer account; until then iPhone users can use
*Share → Add to Home Screen* on the website, which installs it like an app.

## Connecting Supabase

1. Create a project at https://supabase.com (free tier is fine).
2. **SQL Editor → New query**: paste `supabase/schema.sql` and run it. This creates the `sessions`,
   `mantras` and `images` tables with row-level security and the public `mala-images` storage bucket.
3. **Authentication → Sign In / Providers**: turn on **Allow anonymous sign-ins**. Each device gets its own
   private account automatically; no login screen is needed.
4. **Project Settings → API**: copy the Project URL and the `anon` public key.
5. Put the Project URL and the **publishable** key in `.env.production` (already done for this project).
   Never use the secret key in this app.

### Accounts (sign-in)

1. **SQL Editor**: run `supabase/migrations/002_accounts.sql` (adds the `profiles` table). New projects get
   it from `schema.sql` already.
2. **Authentication → URL Configuration**: set **Site URL** to the live site (e.g.
   `https://sumiran-bqx.pages.dev`) and add every address the app runs on (Cloudflare, Netlify,
   `http://localhost:5173`) to **Redirect URLs**.
3. **Authentication → Emails → Templates**: in both **Magic Link** and **Confirm signup**, add the code so
   people can type it in the app, for example:
   ```html
   <h2>Your Sumiran sign-in code</h2>
   <p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
   <p>Or <a href="{{ .ConfirmationURL }}">tap here to sign in</a>.</p>
   ```
4. Supabase's built-in email sender only allows a few emails per hour, which is fine for testing. For real
   use, set up your own sender under **Authentication → Emails → SMTP Settings** (e.g. Resend, Brevo).
5. Optional Google sign-in: enable the Google provider in Supabase, then add `VITE_AUTH_GOOGLE=true` to
   `.env.production`.

### Moving malas saved before accounts existed

Data saved by an older version of the site (for example the Netlify site) is stored under an automatic
anonymous account. `supabase/claim_old_data.sql` moves it into your real account: run step 1 to find the
anonymous account, then step 2 with your email. If that data never reached Supabase, use **History → Add
a past jaap** instead.

The sync badge in the app header shows **Synced**, **Offline**, **Not synced** or **On this device**
(Supabase not configured).
