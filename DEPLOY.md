# Cadence — Zero-Card Production Deployment Guide

> **Stack ($0 Forever, No Credit Card):** Cloudflare Pages (Frontend) · Render Free (Spring Boot API) · cron-job.org (Keep-Awake Ping) · Neon Free (PostgreSQL 16) · Upstash Free (Redis 7) · Resend Free (SMTP)

---

## Live Origins
- **Frontend:** `https://cadence-hub-7rz.pages.dev`
- **Backend API:** `https://cadence-api-xxxx.onrender.com` *(assigned by Render in Step 4)*

---

## Step 1: Create Neon PostgreSQL (Free)
1. Go to https://neon.tech → sign up → **Create project** (`cadence`, PostgreSQL 16).
2. Copy your connection values (drop `channel_binding=require` if present):
   - `DATABASE_URL` = `jdbc:postgresql://YOUR_NEON_HOST/neondb?sslmode=require`
   - `POSTGRES_USER` = your Neon username (e.g. `neondb_owner`)
   - `POSTGRES_PASSWORD` = your Neon password

## Step 2: Create Upstash Redis (Free)
1. Go to https://upstash.com → sign up → **Create Database** (`cadence-redis`).
2. Copy the **TLS Redis URL**:
   - `REDIS_URL` = `rediss://default:YOUR_TOKEN@YOUR_HOST.upstash.io:6379`

## Step 3: Create Resend API Key (Free SMTP)
1. Go to https://resend.com → sign up → **API Keys → Create API Key** (Sending access).
2. Copy your API key:
   - `SMTP_PASSWORD` = `re_xxxxxxxxx` *(already pre-filled host `smtp.resend.com`, port `587`, username `resend`, from `onboarding@resend.dev` in `render.yaml`)*

## Step 4: Deploy Backend on Render Free (Zero Card)
1. Go to https://render.com → **Sign in with GitHub**.
2. Click **New → Blueprint** → select `UDAY525/candence` (branch `main`). Render reads [`render.yaml`](./render.yaml) automatically.
3. Paste the 5 secret values when prompted:
   - `DATABASE_URL`
   - `POSTGRES_USER`
   - `POSTGRES_PASSWORD`
   - `REDIS_URL`
   - `SMTP_PASSWORD`
4. Click **Apply**. Render builds `backend/Dockerfile`, runs Flyway migrations against Neon, and validates the schema.
5. Verify your API is live:
   ```text
   https://YOUR-RENDER-URL.onrender.com/actuator/health
   ```
   Expected response: `{"status":"UP"}`

## Step 5: Keep Render Awake with cron-job.org (Free)
Render Free sleeps after 15 minutes of inactivity. Prevent cold starts during your day:
1. Go to https://cron-job.org → create a free account → **Create cronjob**.
2. **Title:** `Cadence API Keep-Alive`
3. **URL:** `https://YOUR-RENDER-URL.onrender.com/actuator/health`
4. **Execution schedule:** Every **12 minutes** *(or only during your workday hours, e.g. 8 AM–11 PM — 1 web service stays within Render's 750 free hours/month even 24/7)*.
5. Save & enable.

## Step 6: Connect Frontend on Cloudflare Pages (`https://cadence-hub-7rz.pages.dev`)
1. Open https://dash.cloudflare.com/8d9e9c4b9c37e413f816f7f7586577df/pages/view/cadence-hub
2. For automatic builds on every `git push` (**recommended**): create/connect the GitHub repo `UDAY525/candence` with:
   - **Root directory:** `frontend`
   - **Build command:** `pnpm build`
   - **Build output directory:** `dist`
   - **Environment variable:** `VITE_API_BASE_URL` = `https://YOUR-RENDER-URL.onrender.com` *(no trailing slash)*
3. Or build locally with `VITE_API_BASE_URL=https://YOUR-RENDER-URL.onrender.com` and drag-and-drop `frontend/dist` under **Create deployment**.

*(Note: If your Pages URL changes from `https://cadence-hub-7rz.pages.dev`, update `APP_CORS_ALLOWED_ORIGINS` and `APP_FRONTEND_URL` in Render's Environment tab.)*

---

## Optional Self-Hosted Alternative (Docker Compose + Caddy)
If you ever move to a VPS or Oracle Cloud Always Free VM later:
- All-in-one (local Postgres + Redis): `docker-compose.prod.yml` + `Caddyfile` + `deploy/oracle-setup.sh`
- Cloud DB/Redis (Neon + Upstash): `docker-compose.cloud.yml` + `Caddyfile.api`
