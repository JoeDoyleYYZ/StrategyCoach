# WebSocket chat smoke test (local)

## Prerequisites

1. Copy `.env.example` to `.env` and set `DATABASE_URL` (Postgres).
2. Run migrations: `pnpm db:migrate`
3. Start API: `pnpm --filter @strategy-coach/api dev` (default port **3001**).

With `DEV_AUTH_BYPASS=true` (default), REST and WebSocket use the pilot user `pilot@strategycoach.dev` without OAuth.

## 1. Create an assessment (REST)

```bash
curl -s -X POST http://localhost:3001/assessments \
  -H "Content-Type: application/json" \
  -d '{"quarterLabel":"2026-Q2"}'
```

Save the returned `id` as `ASSESSMENT_ID`.

## 2. Connect WebSocket

Auth options (pick one):

| Method | Example |
|--------|---------|
| Dev bypass (default) | `ws://localhost:3001/assessments/{ASSESSMENT_ID}/chat` |
| Dev user header | Same URL; REST uses `X-Dev-User-Id: <uuid>` — WS supports `?devUserId=<uuid>` |
| Token query | `?token={"userId":"<uuid>"}` |

### Using `wscat`

```bash
npx wscat -c "ws://localhost:3001/assessments/$ASSESSMENT_ID/chat"
```

Expected first message:

```json
{"type":"connected","phase":"NAME_CAPTURE","status":"IN_PROGRESS","messages":[...]}
```

## 3. Send a chat message

```json
{"type":"message","content":"Alex"}
```

Expected server events (order may include streaming tokens):

1. `{"type":"token","text":"..."}` — zero or more chunks
2. `{"type":"assistant_done","content":"...","phase":"...","phaseTransitioned":true|false,...}`
3. `{"type":"phase_transition","from":"NAME_CAPTURE","to":"ROLE_CAPTURE"}` — when phase advances
4. `{"type":"matrix_ready","matrix":{...}}` — after TASK_SCORING completes and graphing runs

Feedback phases (Wave 3):

- **MATRIX_REVIEW** — FeedbackRunner `MATRIX_SATISFACTION`; `assistant_done` then optional `phase_transition` to `RECOMMENDATIONS`
- **RECOMMENDATIONS** — coaching recommendations prompt; persists recs, transitions to `FEEDBACK_LOOP`
- **FEEDBACK_LOOP** — FeedbackRunner `OUTCOME_DISCUSSION`; completes with `phase_transition` to `COMPLETE`

## 4. PowerShell one-liner (no wscat)

```powershell
$ws = New-Object System.Net.WebSockets.ClientWebSocket
$uri = [Uri]"ws://localhost:3001/assessments/$env:ASSESSMENT_ID/chat"
$cts = New-Object System.Threading.CancellationTokenSource
$ws.ConnectAsync($uri, $cts.Token).Wait()
# Read connected frame, then send UTF-8 JSON message frame manually — wscat is simpler on Windows.
```

Prefer **wscat** or the web UI (`pnpm dev`) for interactive testing.

## 5. Full UI path

```bash
pnpm dev
```

Open the web app, create/select an assessment, and use the chat panel — it uses the same WebSocket endpoint and event types.
