# Cadence — Focus Timer & Async Standup Hub

A calm workday companion combining a **server-authoritative focus timer** with **auto-filled async daily standups**, gentle team presence, blocker tracking, and workday-aware streaks.

> **Stack:** Spring Boot 3.4 (Java 21) · React 19 + TypeScript (Strict, Vite, Tailwind v4) · PostgreSQL 16 (Flyway) · Redis 7 · Caddy

---

## Features

### Focus Timer
- **Server-authoritative countdown:** Synced via `serverNow` clock-offset compensation — stays accurate across tab throttling, laptop sleep, and refreshes.
- **Presets & custom durations:** `25m` Focus, `50m` Deep Work, `5m` Break, `15m` Rest, or custom `5–120m`.
- **Full state machine:** Start, pause, resume, complete early, or cancel — backed by a database partial unique index (max 1 active session per user) and `Idempotency-Key` support.
- **Background safety:** ShedLock-guarded scheduled jobs auto-complete expired running timers and clean up stale paused sessions (`> 12h`).
- **Task linking & live polish:** Launch sessions directly from Today's Plan (`▶ Focus`), dynamic browser tab title (`24:15 · Cadence`), synthesized Web Audio chimes (mute, volume, preview), and optional desktop notifications.

### Async Daily Standups & Blockers
- **One-click Auto-Fill:** Pulls completed focus sessions and checked tasks directly into yesterday's summary.
- **One-click Carry Over:** Imports unfinished items from the previous workday's plan.
- **Late-night grace window:** Between `00:00–02:59` local time, submit standups targeting either today or yesterday.
- **Blocker lifecycle:** Flag blockers (`LOW | MEDIUM | HIGH`) with optional teammate assignment; unresolved blockers automatically resurface until moved `OPEN → ACKNOWLEDGED → RESOLVED`.
- **Energy check-in:** Optional daily `1–5` mood/energy score.

### Team Workspaces & Real-Time Sync
- **Zero-friction solo start:** Signup automatically creates a **Personal Workspace**; create or join **Team Workspaces** anytime via expiring, use-capped invite links (atomic redemption).
- **Passive live presence:** See teammates currently in focus (`Focusing · 18m left`) vs available without intrusive tracking.
- **Filterable standup feed:** Filter by date, member, or open blockers, and see who has submitted vs pending.
- **Zero-leak SSE:** Single-use 30-second Redis tickets power real-time cross-tab and team updates with exponential-backoff reconnection and offline reconciliation.

### Streaks, Analytics & UX
- **Workday-aware streaks:** Custom Mon–Sun workdays bitmask so weekends/off-days never break streaks. Earn 1 **Streak Freeze** every 7 consecutive workdays (max 2).
- **Visual insights:** 12-week focus heatmap (with yellow standup indicator dots), weekly focus bar chart (Recharts), peak focus window, standup consistency %, and session log.
- **Security:** In-memory Access JWT (15m) + HttpOnly Refresh Cookie (7d) with rotation and replay-attack family revocation, Redis atomic rate limiting, and fail-fast production JWT validation.
- **Modern UI:** Minimalist Yellow · White · Green design system, custom botanical illustrations, smooth Framer Motion transitions, and People + Timer branding.

---

## Architecture

```mermaid
flowchart LR
    User["Browser / Multi-Tab SPA<br/>(React 19 + TS + TanStack Query)"]
    Proxy["Reverse Proxy<br/>(Local: Vite | Prod: Caddy HTTPS)"]
    API["Spring Boot 3.4 API<br/>(Auth · Workspaces · Timer · Standups · Analytics)"]
    Jobs["ShedLock Jobs<br/>(Sweeper · Stale Cleanup · Streak Eval)"]
    PG[("PostgreSQL 16<br/>Flyway Managed")]
    Redis[("Redis 7<br/>Pub/Sub · Rate Limit · SSE Tickets")]
    SMTP["Mailpit (Local) /<br/>SMTP (Prod)"]

    User -->|"REST + Idempotency-Key"| Proxy
    User -.->|"SSE Stream (30s Ticket)"| Proxy
    Proxy --> API
    API --> PG
    API --> Redis
    Redis -.->|"Fan-out Events"| API
    Jobs --> PG
    Jobs --> Redis
    API --> SMTP
```

---

## Local Quick Start

1. **Start infrastructure** (PostgreSQL 16, Redis 7, Mailpit):
   ```bash
   docker compose up -d
   ```
   *(If port `5432` is already used by a local PostgreSQL service, create a `.env` file setting `POSTGRES_PORT=5434` and `DATABASE_URL=jdbc:postgresql://localhost:5434/cadence`.)*

2. **Run the backend** (from `backend/`):
   ```bash
   cd backend
   SPRING_PROFILES_ACTIVE=local mvn spring-boot:run
   ```

3. **Run the frontend** (from `frontend/`):
   ```bash
   cd frontend
   pnpm install
   pnpm dev
   ```

### Local URLs
| Service | URL |
|---|---|
| Frontend App | http://localhost:5173 |
| Swagger UI | http://localhost:8080/swagger-ui.html |
| OpenAPI JSON | http://localhost:8080/v3/api-docs |
| Health Check | http://localhost:8080/actuator/health |
| Mailpit Web UI | http://localhost:8025 |

---

## Testing

Backend integration tests run against isolated **Testcontainers** (PostgreSQL 16 + Redis 7), so they never touch your local dev database:

```bash
cd backend
mvn test
```

Frontend strict typecheck & production build (`strict: true`, `exactOptionalPropertyTypes: true`):

```bash
cd frontend
pnpm build
```

---

## Production Deployment

Full zero-cost, zero-sleep self-hosting instructions for **Oracle Cloud Always Free + Docker Compose + Caddy (Auto HTTPS)** are in [DEPLOY.md](./DEPLOY.md).

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```
