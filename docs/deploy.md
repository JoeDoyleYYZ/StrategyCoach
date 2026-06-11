# StrategyCoach — Deploy guide

## Prerequisites

- Node.js 20+, pnpm 9
- PostgreSQL 16+ (managed: Railway, Fly.io, Neon, Supabase, etc.)
- `CURSOR_API_KEY` (API server only — never in web env)
- `SESSION_SECRET` — long random string; rotate to invalidate sessions

## Environment variables

| Variable | Service | Required | Notes |
|----------|---------|----------|-------|
| `DATABASE_URL` | API | Yes | PostgreSQL connection string |
| `CURSOR_API_KEY` | API | Pilot yes | Coaching agents; graceful degradation if missing |
| `SESSION_SECRET` | API | Yes | Signs `sc_session` cookie |
| `DEV_AUTH_BYPASS` | API | Staging: `false` | Set `true` only for local dev |
| `CORS_ORIGINS` | API | Yes | Web origin(s), comma-separated |
| `VITE_API_URL` | Web build | Yes | Public API URL baked into static build |
| `RATE_LIMIT_MAX` | API | No | Default 120 req/min |
| `WS_MESSAGE_RATE_LIMIT` | API | No | Default 30 chat messages/min |

Copy `.env.example` and fill values before deploy.

## Database migrations

**Run on every deploy** before starting the API:

```bash
pnpm db:migrate
```

In CI and Docker Compose this runs automatically. On Railway/Fly, add a release command:

```bash
pnpm --filter @strategy-coach/api db:migrate
```

## Local staging parity (Docker Compose)

```bash
docker compose up --build
```

- PostgreSQL: `localhost:5432`
- API: `http://localhost:3001`
- Web: `http://localhost:5173`

Migrations run via the `api` service `command` before `node dist/index.js`.

## Docker (API only)

```bash
docker build -f Dockerfile -t strategycoach-api .
docker run --env-file .env -p 3001:3001 strategycoach-api
```

## Docker (Web static)

```bash
docker build -f Dockerfile.web --build-arg VITE_API_URL=https://api.example.com -t strategycoach-web .
```

Serve with any static host (nginx, Cloudflare Pages, S3, etc.).

## Railway (example)

1. Create PostgreSQL plugin → copy `DATABASE_URL`
2. Deploy API from repo root with `Dockerfile`
3. Set env: `DATABASE_URL`, `CURSOR_API_KEY`, `SESSION_SECRET`, `DEV_AUTH_BYPASS=false`, `CORS_ORIGINS=https://your-web.up.railway.app`
4. Release command: `pnpm --filter @strategy-coach/api db:migrate`
5. Deploy web with `Dockerfile.web` and `VITE_API_URL` pointing to API URL

## Fly.io (example)

```bash
fly postgres create
fly secrets set DATABASE_URL=... CURSOR_API_KEY=... SESSION_SECRET=...
fly deploy --dockerfile Dockerfile
```

Run migrations via `fly ssh console` or a one-off machine:

```bash
fly ssh console -C "pnpm --filter @strategy-coach/api db:migrate"
```

## Post-deploy smoke

```bash
curl https://api.example.com/health
```

Expect `{"status":"ok","services":{"api":"ok","database":"ok"}}`.

## Backups

Configure daily automated backups on your PostgreSQL provider (native snapshots or `pg_dump` cron). Document restore procedure before pilot.

## HTTPS

Staging and production must use HTTPS. Set `CORS_ORIGINS` to `https://` web URLs only.
