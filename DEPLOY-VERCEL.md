# Deploy "My Horror Diary" to Vercel (root-hosted)

This is the exact, copy-follow checklist for the **owner** to deploy the app to
Vercel. The app ships as a **root-hosted** site (base `/`) with two serverless
functions under `api/`. The repo already contains everything Vercel needs —
`vercel.json`, the Vite build, and the `api/` functions. You do **not** edit any
code to deploy.

> **The one human step is yours:** signing in to Vercel, importing the repo, and
> typing the secret API key into Vercel's UI. Nothing in this repo or in chat
> ever holds a real key.

---

## What is already set up (no action needed)

- **`vercel.json`** at the repo root:
  - `buildCommand: npm run build`, `outputDirectory: dist` (Vite output).
  - **SPA rewrite:** every route except `/api/*` falls back to `/index.html`, so
    client-side routing and the PWA work. `/api/*` is **not** rewritten — the
    functions serve directly.
  - **Functions:** `api/story.ts` (`maxDuration: 60`) and `api/embed.ts`
    (`maxDuration: 30`). Story generation can be slow, so the story function gets
    the longer budget.
- **Root base (`/`):** the build already emits assets, the PWA manifest
  (`start_url`/`scope`) and the service-worker scope all at `/`. This is a
  **root** deploy, *not* the GitHub Pages `/kiroween/` subpath (that Pages
  workflow is for the throwaway prototype on another branch — ignore it here).
- **Keys stay server-side:** both functions read the key from `process.env`
  inside the function only. A build-time test (`clientBundle.test.ts`) fails CI
  if any secret name leaks into the browser bundle.

---

## Step 1 — Connect the repo to Vercel

> **Blast radius:** read-only until you deploy. Importing links the GitHub repo
> to a Vercel project and queues a first build; it changes nothing in the repo.

1. Sign in at [vercel.com](https://vercel.com) with the account that should own
   this project (GitHub login is simplest).
2. Click **Add New… → Project**, then **Import** the GitHub repo
   **`fresfrida/kiroween`**. Authorize Vercel for the repo if prompted.
3. On the configure screen:
   - **Framework Preset:** `Vite` (Vercel detects it; confirm it reads `Vite`).
   - **Root Directory:** leave as the repo root (`./`). The app lives at the
     root, not in a subfolder.
   - **Build & Output:** leave as detected — `vercel.json` already pins
     `npm run build` and `dist`, so you do not type these.
4. **Which branch deploys to Production — recommendation:** set the
   **Production Branch** to **`dev`**. `dev` is the complete, CI-green app today,
   and the acceptance PR targets `dev`. Every push to `dev` then redeploys
   Production; every other branch and PR gets an automatic **Preview** URL.
   *(If you later cut a `main`/release branch, switch the Production Branch to it
   in **Settings → Git**.)*

> Do **not** click **Deploy** yet — set the environment variables first (Step 2),
> or the first deploy runs without a key and the app falls back to the built-in
> stub story.

---

## Step 2 — Set the project environment variables

Set these in **Vercel → your project → Settings → Environment Variables**. Add
each for both **Production** and **Preview** environments.

> **Blast radius:** these configure the running functions only. They are
> server-side; they are never bundled into the browser. **Type the key into
> Vercel's UI — never into the repo, a file, or this chat.**
>
> **Never prefix any of these with `VITE_`.** A `VITE_` prefix inlines the value
> into the browser bundle and leaks your key to every visitor.

### Required (to light up the live AI story)

| Variable | Value | Notes |
|----------|-------|-------|
| `LLM_PROVIDER` | `openai` | The wired provider path. |
| `LLM_API_KEY` | *(your OpenAI secret key, `sk-…`)* | **Secret.** Entered only in Vercel's UI. |
| `LLM_MODEL` | `gpt-4o-mini` | Matches the code default; any OpenAI chat model id works. |
| `LLM_BASE_URL` | *(leave blank)* | Blank uses `https://api.openai.com/v1`. Set only for a compatible/self-hosted gateway. |

**If you leave `LLM_API_KEY` blank,** the app still deploys and runs — the story
route returns a deterministic built-in stub (no network). Set the key to get
real AI stories.

### Embedding (Story Bank search) — no extra key

`api/embed.ts` reuses the **same** `LLM_API_KEY` / `LLM_BASE_URL` above; there is
**no separate embed key**. In v1 the embedder is a deterministic local stub, so
Story Bank search works even with the key blank. No extra variable to set.

### Optional — v2 story-store service (leave unset)

Only if you later deploy the droppable Lightsail store service. The app runs
fully without them; leave both blank for this deploy.

| Variable | Value | Notes |
|----------|-------|-------|
| `STORY_STORE_URL` | *(blank)* | Base URL of the store service. Blank = not configured. |
| `STORY_STORE_KEY` | *(blank)* | Shared secret header. Server-side only. Blank = not configured. |

After saving the variables, trigger the deploy: on the import screen click
**Deploy**, or from **Deployments** redeploy the latest commit so it picks up the
new variables.

---

## Step 3 — Verify after deploy

Open the deployment's `*.vercel.app` URL (Vercel shows it on the Deployments
page) and confirm:

1. **Public URL:** open the `*.vercel.app` link in a private/incognito window —
   it loads with no login. The site is public.
2. **Live AI story:** in **Live AI** mode, write a short diary entry, pick an
   intensity, submit. A real, varied story plays out beside the school map
   (map effects fade in, thoughts update). *(If it instead shows the same
   canned story every time, the key did not take — recheck `LLM_API_KEY` in
   Settings and redeploy.)*
3. **Story Bank mode:** toggle to **Story Bank**, submit an entry, and confirm a
   saved story plays with its Story-Bank badge.
4. **No key in the page:** view source / DevTools **Network** — the key never
   appears; story generation calls `/api/story`, embedding calls `/api/embed`.

---

## Troubleshooting

- **Story route always returns the stub:** `LLM_API_KEY` is blank or wrong, or
  `LLM_STUB=1` is set — remove `LLM_STUB`, fix the key, redeploy.
- **404s on a client route refresh:** confirm `vercel.json` is at the repo root
  (it is) — the SPA rewrite handles deep links.
- **Function timeout on story generation:** the story function allows 60s. On a
  Hobby plan the platform cap may be lower; upgrade the plan or shorten the
  requested output if generation times out.
