# Lumen — Deployment Guide

Two services on two best-in-class platforms:

- **Frontend** (Next.js) → **Vercel** (free, instant deploys, edge CDN, auto SSL)
- **Backend + DB** (FastAPI + Postgres 16) → **Railway** (handles long-running SSE streams which Vercel serverless can't)

Total cost: **$0/mo** to start. Railway gives ~$5 free credit; that runs Lumen for ~2 weeks of light demo traffic. Vercel's hobby tier is fully free.

---

## 🎯 1-page overview

```
Browser ── HTTPS ──► Vercel (Next.js)
                          │  /api/* rewrites (next.config.mjs)
                          ▼
                    Railway (FastAPI :8000)
                          │  asyncpg
                          ▼
                  Railway Postgres 16
                          │
                          ▼
                External APIs · OpenRouter (Gemma 4) · ElevenLabs
```

---

## Part 1 · Deploy the backend to Railway

### Step 1 — Create a Railway project

1. Sign up / log in at https://railway.app
2. Click **New Project** → **Deploy from GitHub repo**
3. Authorise Railway to access your GitHub
4. Pick your repo: `singhrj002/hacknation5-Lumen` (or whichever)

### Step 2 — Add a Postgres database

1. Inside the Railway project, click **+ New** → **Database** → **Add PostgreSQL**
2. Railway provisions a managed Postgres 16 instance
3. Click on the Postgres service → **Variables** tab → note the `DATABASE_URL` value
4. **Important:** change `postgresql://` to `postgresql+asyncpg://` in your backend's `DATABASE_URL` env var (SQLAlchemy + asyncpg needs that scheme)

### Step 3 — Configure the backend service

In the Railway project:

1. Click on the **backend service** (your repo)
2. Go to **Settings** → **Service Source** → set **Root Directory** to `backend/`
3. Railway detects [`backend/railway.json`](backend/railway.json) and uses the existing Dockerfile
4. Go to **Settings** → **Networking** → click **Generate Domain** → copy the URL (e.g. `https://lumen-backend-production-abcd.up.railway.app`)

### Step 4 — Set environment variables

Click on the backend service → **Variables** tab → add:

| Variable | Value |
|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://...` (Railway's, with the scheme swap above) |
| `OPENROUTER_API_KEY` | your OpenRouter key |
| `OPENROUTER_MODEL` | `google/gemma-4-27b-it` |
| `OPENROUTER_APP_TITLE` | `Lumen` |
| `OPENROUTER_APP_REFERRER` | `https://YOUR-VERCEL-URL.vercel.app` *(fill in after Step 6)* |
| `ELEVENLABS_API_KEY` | your ElevenLabs key |
| `ELEVENLABS_VOICE_ID` | `21m00Tcm4TlvDq8ikWAM` *(or any voice id)* |
| `ELEVENLABS_MODEL_ID` | `eleven_turbo_v2_5` |
| `ELEVENLABS_STT_MODEL` | `scribe_v1` |
| `FRONTEND_ORIGIN` | `https://YOUR-VERCEL-URL.vercel.app` *(fill in after Step 6)* |

### Step 5 — Deploy + verify

1. Railway auto-deploys on every push to `main`
2. Watch the deploy log; first boot runs `init_db()` + `seed()` — ~30 seconds
3. Hit `https://YOUR-BACKEND.up.railway.app/api/health` → should return `{"status":"ok"}`
4. Hit `https://YOUR-BACKEND.up.railway.app/docs` → FastAPI Swagger UI listing every endpoint

---

## Part 2 · Deploy the frontend to Vercel

### Step 6 — Import the repo

1. Sign up / log in at https://vercel.com
2. **Add New** → **Project** → import the same GitHub repo
3. **Root Directory:** set to `frontend/`
4. Vercel auto-detects Next.js from [`frontend/vercel.json`](frontend/vercel.json)

### Step 7 — Set environment variables

Under **Environment Variables**, add (for **Production**, **Preview**, AND **Development** scopes):

| Variable | Value |
|---|---|
| `BACKEND_URL` | `https://YOUR-BACKEND.up.railway.app` (from Step 3) — **no trailing slash** |

> 🔥 **Important:** `BACKEND_URL` is read at *build time* by `next.config.mjs` (the rewrites are baked into the route manifest). Setting this AFTER deploying = it won't take effect. Always trigger a redeploy after changing it.

### Step 8 — Deploy

1. Click **Deploy**
2. Vercel builds in ~2 minutes
3. Copy the deployment URL (e.g. `https://hacknation5-lumen.vercel.app`)

### Step 9 — Close the loop

Back on Railway, update the backend variables:

- `FRONTEND_ORIGIN` → `https://hacknation5-lumen.vercel.app`
- `OPENROUTER_APP_REFERRER` → same URL

Railway redeploys automatically (~10s).

---

## ✅ Verify the live demo

Open `https://hacknation5-lumen.vercel.app`:

- [ ] Landing page loads with the hero animation
- [ ] `/youth/login` — pick a profile (e.g. Asha)
- [ ] Dashboard renders with the 3D MapLibre map + matched employers
- [ ] Click "✨ Generate live course" in the Opportunity Blocker → modules stream in (proves SSE works end-to-end)
- [ ] `/intelligence` → World Map, Skill Demand Panel, "Run Policy Council" all work

If anything 502s, check the **backend logs** in Railway's dashboard — usually a missing env var.

---

## 🎬 For the Kaggle / hackathon submission

The "Live Demo" URL in the submission form is your **Vercel URL** (the frontend). That's what judges click. The backend Railway URL stays invisible behind the rewrites.

Add this snippet to your submission text:

> **Live demo:** https://hacknation5-lumen.vercel.app
> **Source code:** https://github.com/singhrj002/hacknation5-Lumen
> **Stack:** Next.js 14 frontend on Vercel · FastAPI + PostgreSQL on Railway · Gemma 4 via OpenRouter · ElevenLabs voice · 18 streaming AI agents

---

## 🛠️ Troubleshooting

| Symptom | Likely cause |
|---|---|
| Frontend loads but `/api/*` returns 502 | `BACKEND_URL` not set in Vercel (set it, then **redeploy**, not just save) |
| Backend logs show CORS error | `FRONTEND_ORIGIN` on Railway doesn't match the Vercel URL exactly (check for trailing slash) |
| Postgres "connection refused" | `DATABASE_URL` is using `postgresql://` instead of `postgresql+asyncpg://` |
| Bridge course never finishes streaming | OpenRouter API key invalid OR rate-limited — check Railway logs |
| Voice doesn't work in production | `ELEVENLABS_API_KEY` missing on Railway |
| Cold-start on first request takes 30s | Railway free tier sleeps the service after inactivity — first hit wakes it. Demo tip: warm it before showing judges by hitting `/api/health` |

---

## 🔁 Alternative: all-Railway (one-platform)

If you'd rather have everything on Railway (one bill, one dashboard):

1. Skip Vercel
2. Add a third Railway service for the frontend using `frontend/Dockerfile`
3. Set `BACKEND_URL` on the frontend service to the Railway *internal* URL: `http://<backend-service-name>.railway.internal:8000`
4. Generate a public domain on the frontend service

Trade-off: simpler topology, but you lose Vercel's CDN, edge functions, and preview deploys.

---

## ⚙️ Auto-deploy on git push

Both Vercel and Railway watch the linked branch (`main` by default). Every `git push origin main` triggers an auto-deploy. To deploy a feature branch:

- **Vercel** — every branch gets an auto-generated preview URL (the CORS regex on the backend already accepts `*.vercel.app`)
- **Railway** — configure a separate environment per branch in **Settings → Environments**

No CI config needed.
