# Sumiran — Mala & Jaap Counter

A mobile-first mala and jaap counter for every tradition. It can be installed to the phone's home screen
(browser menu → *Add to Home screen* / *Install app*).

- **Any count** – 108, 54, 27, 1008, a custom number, or no limit. Optionally repeats malas automatically.
- **Tap or bell (danka) counting** – teach the app your own bell (3 rings) and it counts only sounds that
  match it; claps, voices and other bells are ignored. Strictness, loudness and minimum gap are adjustable.
- **Mantras** – Om, Navkar, Om Namah Shivaya, Hare Krishna, Gayatri, Shri Ram, Om Mani Padme Hum and
  Waheguru built in; add, edit and delete your own. The mantra shows while you count.
- **Images** – choose the built-in image, upload your own photos, or show none.
- **History** – every completed or saved mala with time, duration, mantra and counting mode, plus a
  7-day chart, weekly totals and a daily streak.
- **Timer** – starts with the first bead, can be paused.

Everything is saved on the device. When Supabase is configured, history, mantras and images are also
synced to the cloud (changes made offline are queued and uploaded later).

## Development

```bash
npm install
npm run dev
```

## Deploying on Cloudflare Pages

The Supabase settings are in `.env.production`, so no environment variables need to be entered anywhere.

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Pick the GitHub repository `mala_counter`, production branch `main`.
3. Build settings: framework preset **React (Vite)** (or **None**), build command `npm run build`,
   build output directory `dist`.
4. **Save and Deploy**. Every push to `main` deploys again automatically.

`public/_headers` sets caching for Cloudflare. The app is a single page, so no redirect rules are needed.
Netlify still works too (`netlify.toml`).

## Connecting Supabase

1. Create a project at https://supabase.com (free tier is fine).
2. **SQL Editor → New query**: paste `supabase/schema.sql` and run it. This creates the `sessions`,
   `mantras` and `images` tables with row-level security and the public `mala-images` storage bucket.
3. **Authentication → Sign In / Providers**: turn on **Allow anonymous sign-ins**. Each device gets its own
   private account automatically; no login screen is needed.
4. **Project Settings → API**: copy the Project URL and the `anon` public key.
5. Put the Project URL and the **publishable** key in `.env.production` (already done for this project).
   Never use the secret key in this app.

The sync badge in the app header shows **Synced**, **Offline**, **Not synced** or **On this device**
(Supabase not configured).
