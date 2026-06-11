# StrategyCoach

Strategic Focus & Delegation Tool — quarterly self-assessment with coaching chat and an interactive Strategic-ness × Relevance matrix.

See [PLAN.md](./PLAN.md) for architecture and implementation checklist.

## Quick start (local)

```bash
pnpm install
cp .env.example .env
# Start PostgreSQL and set DATABASE_URL in .env
pnpm db:migrate
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:3001/health

## Environment variables

| Variable | Where | Notes |
|----------|-------|-------|
| `DATABASE_URL` | API | PostgreSQL connection string |
| `CURSOR_API_KEY` | **API only** | Never set `VITE_*` for this — see security note below |
| `SESSION_SECRET` | API | Signs `sc_session` HttpOnly cookie; rotate to invalidate sessions |
| `DEV_AUTH_BYPASS` | API | `true` for local dev; `false` on staging/production |
| `VITE_API_URL` | Web build | Public API base URL |

Full list: [.env.example](./.env.example). Deploy: [docs/deploy.md](./docs/deploy.md).

## Authentication

### Local development (`DEV_AUTH_BYPASS=true`)

- Auto-login as `DEV_AUTH_USER_EMAIL`, or pass `X-Dev-User-Id: <uuid>` header.
- `POST /auth/dev` with `{ "email": "..." }` creates/fetches a user and sets `sc_session` cookie.

### Staging / production (`DEV_AUTH_BYPASS=false`)

- Requires valid `sc_session` cookie signed with `SESSION_SECRET` (HMAC-SHA256).
- Magic link or Google OAuth can replace `POST /auth/dev` — wire the same cookie on successful sign-in.
- **Rotate `SESSION_SECRET`** on a schedule or after compromise; all sessions invalidate.

## Agent retry policy

Coaching uses `@cursor/sdk` with two distinct failure modes (see `apps/api/src/agents/agent-retry.ts`):

| Failure | Meaning | Retry? |
|---------|---------|--------|
| `CursorAgentError` (thrown) | Run never started (auth, network, rate limit) | Yes, when `isRetryable` |
| `run.status !== "finished"` | Run started but failed | No — log `run_id`, show user message |

If `CURSOR_API_KEY` is unset, chat WebSocket closes with a friendly message; manual task entry still works.

## Security

- **`CURSOR_API_KEY` must not appear in the web bundle.** Only `VITE_API_URL` is exposed to the browser. CI greps `apps/web/dist` after build.
- Assessment routes use `requireAssessmentForUser` — users can only access their own assessments.

## Pilot

- Facilitator guide: [docs/pilot-guide.md](./docs/pilot-guide.md)
- Data deletion: [docs/data-delete-request.md](./docs/data-delete-request.md)

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Web + API concurrently |
| `pnpm build` | Build all packages |
| `pnpm test` | Vitest across workspace |
| `pnpm db:migrate` | Apply PostgreSQL migrations |
| `pnpm agents:test` | Agent golden scenarios |
| `pnpm sdk:smoke` | Live Cursor SDK smoke (needs `CURSOR_API_KEY`) |

## Docker

```bash
docker compose up --build
```

See [docs/deploy.md](./docs/deploy.md) for Railway/Fly.io and migration-on-deploy details.
