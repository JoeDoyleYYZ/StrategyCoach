# StrategyCoach — Implementation Plan

A detailed plan for building the Strategic Focus & Delegation Tool: a web application that helps high-value employees optimize workload through quarterly self-assessment, interactive coaching, and a Strategic-ness × Relevance matrix.

**Source spec:** [Agent Design: Strategic Focus & Delegation Tool](https://docs.google.com/document/d/19YpLN7LZn1SSEVDglKYRwi6ADyO_Gds1bzYIv1ZjXJk/edit)

**Decisions locked for v1:**

| Area | Choice |
|------|--------|
| UX | Web app (chat + matrix visualization) |
| Stack | TypeScript, `@cursor/sdk`, Node |
| Data ingestion (MVP) | Manual activity entry only |
| OKR / priorities | Coaching interview each quarter |
| User identity in coaching | Name captured at start; all agents address user by name |
| Matrix interaction | Interactive drag-to-adjust on matrix (high priority for MVP) |
| Persistence | PostgreSQL database; full assessment history for future review |
| Testing (MVP) | Pilot with real users |
| Build strategy | Multi-agent waves per §8 |

---

## 1. Goals & success criteria

### Product goals

1. **Quarterly reflective cadence** — Users complete a structured assessment at least once per quarter; state persists across sessions.
2. **Structured task inventory** — Every work item has: Task, Horizon, Strategic-ness, Relevance (and metadata for coaching).
3. **Visual prioritization** — Interactive 2×2 matrix (Strategic-ness horizontal, Relevance vertical) with horizon color-coding.
4. **Actionable coaching** — Prescriptive recommendations (delegation templates, automation suggestions) tied to matrix position.
5. **Feedback loop** — Track outcomes of suggestions (e.g. Offloaded vs Ignored) to improve future coaching.

### MVP success criteria (pilot-ready)

- A pilot user can sign in, provide their **name** (agents use it throughout coaching), start a quarterly assessment, describe their role and corporate priorities, enter tasks manually, complete the coaching interview, view the matrix, **drag tasks to adjust position**, receive recommendations, and log outcomes.
- **All assessment data persists in PostgreSQL** — chat, tasks, matrix positions (including drag adjustments), recommendations, and outcomes — so users can resume in-progress quarters and **review completed assessments later**.
- Matrix renders correctly for 5–30 tasks with correct axis placement, horizon colors, and **responsive drag interaction** with positions saved on drop.
- Pilot cohort (3–8 users) completes at least one full cycle with qualitative feedback collected.

---

## 2. System architecture

### High-level diagram

```mermaid
flowchart TB
    subgraph client [Web App - React]
        ChatUI[Coaching Chat UI]
        MatrixUI[2x2 Matrix View]
        TaskForm[Manual Task Entry]
    end

    subgraph api [API Layer - Node]
        REST[REST / WebSocket API]
        StateStore[Assessment State Store]
        MatrixSvc[Matrix Computation Service]
    end

    subgraph agents [Agent Layer - @cursor/sdk]
        Orchestrator[Orchestrator Agent]
        Coaching[Coaching & Interaction Agent]
        Aggregator[Data Aggregator Agent - MVP: manual only]
        Graphing[Graphing Agent]
        Feedback[Feedback & Learning Agent]
    end

    ChatUI --> REST
    MatrixUI --> REST
    TaskForm --> REST
    REST --> StateStore
    REST --> Orchestrator
    Orchestrator --> Coaching
    Orchestrator --> Aggregator
    Orchestrator --> Graphing
    Orchestrator --> Feedback
    Coaching --> StateStore
    Graphing --> MatrixSvc
    MatrixSvc --> StateStore
    Feedback --> StateStore
```

### Runtime split

| Layer | Responsibility |
|-------|----------------|
| **Web frontend** | Chat, forms, matrix visualization, session UX |
| **API server** | Auth, persistence, orchestration triggers, streaming agent output to UI |
| **Cursor SDK agents** | LLM reasoning, interview flow, scoring rubrics, narrative coaching |
| **Matrix service** | Deterministic plotting, color mapping, coordinate normalization (not LLM-dependent) |

**Why split matrix logic from the Graphing Agent:** Plotting and color rules are fixed (see §4.4). The Graphing Agent validates LLM-produced scores and produces structured JSON; the Matrix Service renders consistently in the UI and enables drag-adjust without re-invoking the model.

---

## 3. Repository structure (proposed)

```
StrategyCoach/
├── PLAN.md
├── package.json                 # workspace root
├── apps/
│   ├── web/                     # React + Vite frontend
│   │   ├── src/
│   │   │   ├── components/      # Chat, Matrix, TaskEntry
│   │   │   ├── pages/           # Assessment, Dashboard, History
│   │   │   └── api/             # client SDK
│   └── api/                     # Node API + agent orchestration
│       ├── src/
│       │   ├── routes/
│       │   ├── agents/          # SDK agent definitions & prompts
│       │   ├── services/        # matrix, assessment state
│       │   └── db/              # schema, migrations
├── packages/
│   ├── shared/                  # types, Zod schemas, constants
│   └── agent-prompts/           # versioned prompt templates
├── .cursor/
│   └── skills/                  # optional project skills for dev agents
├── scripts/
│   └── seed-pilot-data.ts
└── docs/
    ├── pilot-guide.md
    ├── agent-specs/
    └── build-agent-briefs/      # per-agent Cursor brief files (see §8.7)
```

---

## 4. Agent team — specifications & build order

The Google Doc lists four specialized agents plus an orchestrator. **Note:** The doc duplicates “Coaching & Interaction Agent” as orchestrator and as interview agent. This plan treats them as:

- **Orchestrator** — coordinates flow and state.
- **Coaching & Interaction** — user-facing interview and reflection.

### 4.1 Orchestrator Agent (center)

**Role:** Primary coordinator. Owns assessment session state machine, routes work to specialized agents, merges outputs into `AssessmentState`.

**SDK pattern:** `Agent.create` + multi-turn `agent.send` per assessment session; resume via `Agent.resume` when user returns mid-quarter.

**State machine:**

```
NOT_STARTED → NAME_CAPTURE → ROLE_CAPTURE → PRIORITIES_CAPTURE → TASK_COLLECTION
    → TASK_SCORING → MATRIX_REVIEW → RECOMMENDATIONS → FEEDBACK_LOOP → COMPLETE
```

**User name:** The first coaching phase after `NOT_STARTED` is `NAME_CAPTURE`. The user’s name is stored on the `users` record (and echoed in `assessment_context` for audit) and injected into **every** agent prompt as `userName` so coaching feels personal (e.g. “Sarah, which of these feels most strategic for you this quarter?”).

**Hand-offs:**

| Phase | Delegate to | Input | Output |
|-------|-------------|-------|--------|
| Name | Coaching | user messages | `userName` (persisted to DB) |
| Role + priorities | Coaching | user messages, `userName` | `role`, `seniorityLevel`, `quarterlyPriorities[]` |
| Task collection | Coaching (+ Aggregator in Phase 2) | role, priorities | `tasks[]` draft |
| Scoring | Coaching | tasks, role, priorities | scored `TaskRecord[]` |
| Matrix render | Graphing | scored tasks | `MatrixPayload` JSON |
| User adjustments | Coaching + Graphing + UI drag | user deltas, drag events | updated coordinates (persisted) |
| Recommendations | Coaching | matrix snapshot | `Recommendation[]` |
| Outcome logging | Feedback | user outcomes | `OutcomeLog[]`, tuning hints |

**Build artifacts:**

- `apps/api/src/agents/orchestrator/prompt.ts` — system prompt with state machine rules
- `apps/api/src/agents/orchestrator/handlers.ts` — phase transitions, validation
- `packages/shared/src/assessment-state.ts` — typed state document

**Acceptance criteria:**

- Orchestrator never skips required phases without explicit user opt-out.
- Invalid agent JSON is retried once with schema error feedback; falls back to API error to UI.
- `agentId` and `run.id` logged per phase for debugging.

---

### 4.2 Data Aggregator Agent (MVP: manual pathway only)

**Role (full vision):** Synthesize activity from Calendar, Slack, email; surface candidate activities for user validation via Coaching.

**MVP scope:** No external APIs. This agent is a **thin stub** that:

1. Accepts manually entered tasks from the API.
2. Normalizes them into `CandidateActivity` records (title, optional notes, source = `manual`).
3. Passes candidates to Coaching for validation (“Is this still accurate? Anything missing?”).

**Phase 2 extensions (documented, not built in MVP):**

| Source | Nudge example | Integration approach |
|--------|---------------|----------------------|
| Google Calendar | “You attended Standup X three times this week” | OAuth + Calendar API, MCP or service account |
| Slack | “Heavy thread activity in #product-launch” | Slack OAuth, channel/DM metadata (not full message scraping without consent) |
| Email | “Recurring weekly report requests” | Gmail/Graph API, subject/label heuristics |

**Build artifacts:**

- `apps/api/src/agents/aggregator/prompt.ts`
- `apps/api/src/agents/aggregator/manual.ts` — normalize `ManualTaskInput` → `CandidateActivity`
- `packages/shared/src/candidate-activity.ts`

**Acceptance criteria:**

- Manual tasks appear as nudge-style prompts in chat (“You listed: … — still accurate?”).
- Schema identical to future automated nudges so Phase 2 is additive.

---

### 4.3 Coaching & Interaction Agent (primary interface)

**Role:** Unified coaching voice. Conducts interview, facilitates reflection, proposes actions. Produces structured dataset: **Task, Horizon, Strategic-ness, Relevance**.

**Interview sequence (per doc):**

1. **Name** — First question: “What name would you like me to use?” Stored immediately; all subsequent messages use this name.
2. **Role** — Title, scope, team, seniority band (used for relevance rubric).
3. **Quarterly priorities** — User describes what the business cares about this quarter (OKR substitute for MVP).
4. **Task inventory** — Current and upcoming work items (manual entry + Aggregator candidates).
5. **Per-task horizon** — `short` (1 week), `medium` (1 month), `long` (1 quarter), `very_long` (1 year).
6. **Per-task strategic-ness** — Relative importance to business / alignment with stated priorities (ordinal or 1–5 scale, normalized to axis).
7. **Per-task relevance** — Fit for someone at the user’s seniority (`not_relevant` → `highly_relevant`).

**Personalization rule:** Every Coaching, Feedback, and Graphing prompt includes `userName` in the system context. Orchestrator passes `userName` on every hand-off.

**Scoring rubric (embed in prompt):**

- **Strategic-ness:** High = moves stated quarterly priorities, broad scope-of-impact, leverage multiplier.
- **Relevance:** High = only this role/seniority should do it; Low = appropriate to delegate or automate.

**Output schema (`TaskRecord`):**

```typescript
interface TaskRecord {
  id: string;
  title: string;
  description?: string;
  source: "manual" | "calendar" | "slack" | "email";
  horizon: "short" | "medium" | "long" | "very_long";
  strategicness: number;   // 0–1 normalized for axis
  relevance: number;       // 0–1 normalized for axis
  notes?: string;
}
```

**Coaching outputs:**

- Open-ended reflection prompts between phases.
- Delegation template snippets for low-relevance / low-strategic tasks in wrong quadrant.
- Automation suggestions where repetition is detected in task descriptions.

**Build artifacts:**

- `packages/agent-prompts/coaching/system.md` — persona, rubric, JSON output contract
- `packages/agent-prompts/coaching/phases/` — role, priorities, tasks, scoring, recommendations
- `apps/api/src/agents/coaching/runner.ts` — streaming to WebSocket

**Acceptance criteria:**

- Coaching tone is reflective, not prescriptive until recommendations phase.
- Name is captured before role; assistant messages use `userName` consistently after capture.
- Every `TaskRecord` has all four dimensions before Graphing is invoked.
- Recommendations cite matrix quadrant, user role, and address user by name.

---

### 4.4 Graphing Agent

**Role:** Transform structured task set into **2×2 matrix specification** for the UI.

**Axes:**

- **X:** Strategic-ness (low ← → high)
- **Y:** Relevance (low ← → high)

**Horizon colors (per doc):**

| Horizon | Color | Hex (suggested) |
|---------|-------|-----------------|
| Short (1 week) | Red | `#E53935` |
| Medium (1 month) | Yellow | `#FDD835` |
| Long (1 quarter) | Green | `#43A047` |
| Very long (1 year) | Blue | `#1E88E5` |

**Gradient / quadrant semantics (UI):**

- Optional background gradient: low strategic + low relevance = “delegate/automate” zone; high both = “protect/focus” zone.
- Agent outputs `MatrixPayload`; the UI **must** support interactive drag-to-adjust (high priority — not optional for MVP).

### Interactive matrix dragging (MVP requirement)

Dragging is the primary way users refine placement during `MATRIX_REVIEW`, alongside chat-based relative adjustments.

| Behavior | Requirement |
|----------|-------------|
| **When enabled** | `MATRIX_REVIEW` phase and when viewing a completed assessment (read-only chat, draggable matrix for reflection) |
| **Interaction** | Click/touch drag on task marker; live position update while dragging |
| **Constraints** | Clamp to axis bounds (0–1); optional snap guides at quadrant midlines |
| **Persistence** | On `pointerup` / drop: `POST /assessments/:id/matrix/adjust` saves `matrix_x`, `matrix_y`, sets `user_adjusted = true` |
| **Audit** | Each drag writes a row to `matrix_adjustments` (before/after coordinates, timestamp) |
| **Sync** | Optimistic UI update; rollback on API failure with toast |
| **Chat coherence** | After drag, optional Coaching prompt: “You moved *Task X* — does that feel right?” |
| **Overlap** | Slight jitter on initial plot; drag always allowed; zoom/pan for dense matrices |

**Tech:** `@dnd-kit/core` or Recharts custom draggable scatter; map pixel coords ↔ normalized axis via `matrix.ts` helpers shared between web and API.

**Output schema:**

```typescript
interface MatrixPayload {
  tasks: Array<{
    taskId: string;
    x: number;
    y: number;
    horizon: TaskRecord["horizon"];
    label: string;
  }>;
  axisLabels: { x: string; y: string };
  legend: Record<TaskRecord["horizon"], { color: string; label: string }>;
}
```

**Build artifacts:**

- `apps/api/src/services/matrix.ts` — deterministic plot + color mapping
- `apps/api/src/agents/graphing/prompt.ts` — validate/adjust scores, explain placement
- `apps/web/src/components/MatrixChart.tsx` — D3 or Recharts scatter with custom markers

**Acceptance criteria:**

- Colors always match horizon enum (no LLM chooses hex in production — constants in code).
- Re-running Graphing with same scores yields identical coordinates (± deterministic jitter if used for overlap).
- Drag-adjusted coordinates from DB override agent-computed positions when `user_adjusted = true`.

---

### 4.5 Feedback & Learning Agent

**Role:** Final assessment step after matrix is populated.

**Flow:**

1. User reviews matrix; Coaching asks what they would change (user may **drag** markers or describe changes in chat).
2. Changes via drag (persisted immediately) or chat (“move X left of Y”, “higher relevance than Z”) → coordinate updates.
3. User confirms satisfaction.
4. Present prior recommendations; user logs outcomes: `offloaded`, `automated`, `ignored`, `in_progress`, `completed`.
5. Agent captures **tuning hints** (e.g. user consistently rates standups as low strategic) for next quarter.

**MVP learning scope:** Store outcome logs and user adjustment history in DB. **No** automatic model fine-tuning in v1 — export hints into next quarter’s Coaching prompt context.

**Build artifacts:**

- `packages/shared/src/outcome-log.ts`
- `apps/api/src/agents/feedback/prompt.ts`
- `apps/api/src/services/learning-context.ts` — builds prior-quarter summary for Coaching

**Acceptance criteria:**

- User can adjust matrix without re-entering all tasks.
- Outcome logs persist and appear in next assessment’s context block.

---

## 5. Web application — feature breakdown

### 5.1 Pages & flows

| Page | Purpose |
|------|---------|
| **Dashboard** | Quarter status, “Start / Continue assessment”, link to history |
| **Assessment (chat)** | Primary coaching conversation (streaming); name asked first |
| **Task entry panel** | Side panel for manual add/edit while chatting |
| **Matrix view** | Live-updating 2×2 chart; **interactive drag** during review |
| **Recommendations** | Action cards with delegation/automation templates |
| **Outcomes** | Log results of recommendations |
| **History / Review** | Browse past quarters: read-only chat, matrix (draggable for reflection), tasks, outcomes |

### 5.2 Key UI components

- **CoachingChat** — message list, streaming tokens, phase indicator (e.g. “Capturing priorities”).
- **TaskListEditor** — CRUD for manual tasks before/during interview.
- **MatrixChart** — scatter plot, tooltips, **drag-to-adjust** (primary review interaction), legend, zoom/pan.
- **AssessmentHistoryList** — past assessments with quarter label, status, completion date.
- **AssessmentReviewView** — read-only replay of a completed assessment from DB.
- **RecommendationCard** — task link, suggested action, copy-to-clipboard template.
- **OutcomePicker** — per-recommendation status buttons.

### 5.3 API surface (REST + WebSocket)

| Endpoint / event | Description |
|------------------|-------------|
| `POST /assessments` | Create quarterly assessment |
| `GET /assessments/:id` | Load state |
| `POST /assessments/:id/tasks` | Manual task CRUD |
| `WS /assessments/:id/chat` | Stream coaching messages; send user input |
| `PATCH /users/me` | Update display name (also captured in NAME_CAPTURE phase) |
| `POST /assessments/:id/matrix/adjust` | Persist single-task drag adjustment + audit row |
| `POST /assessments/:id/outcomes` | Log recommendation outcomes |
| `GET /assessments` | List user’s assessments (history) |
| `GET /assessments/:id/export` | JSON export for pilot analysis |

### 5.4 Auth (MVP)

- **Auth:** Email magic link or OAuth (Google) for pilot simplicity.
- **Secrets:** `CURSOR_API_KEY` on API server only; never exposed to browser.

---

## 6. Database & persistence strategy

PostgreSQL is **required** for production and pilot staging. SQLite may be used for local dev only via `DATABASE_URL` swap; schema and migrations are identical.

### 6.1 What must be persisted (and why)

| Domain | Persisted artifacts | Future review use |
|--------|---------------------|-------------------|
| **User** | `name`, email, auth identity | Personalized return visits; agent uses `userName` |
| **Assessment** | quarter, status, phase, `agent_id`, timestamps | Dashboard and history list |
| **Context** | role, seniority, quarterly priorities, captured `user_name` snapshot | Replay why tasks were scored |
| **Tasks** | title, description, horizon, scores, matrix x/y, `user_adjusted` | Task inventory over time |
| **Matrix audit** | every drag: before/after coords | See how user refined judgment |
| **Chat** | full message log per phase, `prompt_version` metadata | Read-only conversation replay |
| **Recommendations** | type, body, linked task | What was suggested |
| **Outcomes** | status, notes, timestamps | Feedback loop evidence |
| **Learning hints** | distilled patterns | Next-quarter coaching context |

**Nothing in an assessment workflow lives only in browser memory or agent session** except ephemeral stream tokens. On disconnect, user resumes from DB state.

### 6.2 Stack & tooling

- **ORM / query:** Drizzle ORM or Prisma (pick one at bootstrap; Drizzle recommended for lighter footprint).
- **Migrations:** Versioned SQL in `apps/api/src/db/migrations/`; `pnpm db:migrate` in CI and deploy.
- **Connection:** Pooled URL via `DATABASE_URL`; API health check verifies DB connectivity.
- **Backups:** Daily automated backups on staging/prod (provider-native or `pg_dump` cron).

### 6.3 Data model (tables)

```text
users
  id, email, name, created_at, updated_at

assessments
  id, user_id, quarter_label (e.g. "2026-Q2"), status, current_phase,
  agent_id, created_at, updated_at, completed_at

assessment_context
  assessment_id (PK), user_name, role, seniority_level,
  quarterly_priorities (jsonb), created_at, updated_at

tasks
  id, assessment_id, title, description, source, horizon,
  strategicness, relevance, matrix_x, matrix_y, user_adjusted,
  created_at, updated_at

matrix_adjustments
  id, task_id, assessment_id, matrix_x_before, matrix_y_before,
  matrix_x_after, matrix_y_after, source (drag|chat|agent), created_at

chat_messages
  id, assessment_id, role (user|assistant|system), content, phase,
  metadata (jsonb: prompt_version, run_id), created_at

recommendations
  id, assessment_id, task_id, type (delegate|automate|focus|defer),
  body, created_at

outcome_logs
  id, recommendation_id, status, notes, created_at

learning_hints
  id, user_id, hint_text, source_assessment_id, created_at
```

### 6.4 Indexes (minimum)

- `assessments (user_id, quarter_label)`
- `assessments (user_id, status)`
- `tasks (assessment_id)`
- `chat_messages (assessment_id, created_at)`
- `matrix_adjustments (assessment_id, created_at)`

### 6.5 History & review UX (reads from DB)

- **Dashboard → History** lists all assessments for authenticated user.
- **Completed assessment view** loads chat, matrix, tasks, recommendations, outcomes from DB — no agent re-run.
- **In-progress assessment** restores exact phase, messages, and matrix positions on load.
- **Export** (`GET /assessments/:id/export`) returns full JSON snapshot for facilitator analysis.

---

## 7. Master implementation checklist

Use this section to track progress. Check items as each substep is completed. Phases are ordered; substeps within a phase can often be parallelized.

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done

---

### Phase 0 — Foundation (Week 1)

#### 0.1 Monorepo & tooling

- [ ] Create root `package.json` with pnpm workspaces
- [ ] Add `pnpm-workspace.yaml` (`apps/*`, `packages/*`)
- [ ] Root `tsconfig.base.json` (strict, ES2022, path aliases)
- [ ] ESLint + Prettier shared config package or root config
- [ ] Root scripts: `dev`, `build`, `lint`, `test`, `db:migrate`
- [ ] `.gitignore` (node_modules, .env, dist)
- [ ] `.env.example` with documented variables

#### 0.2 `packages/shared`

- [ ] Package scaffold (`package.json`, `tsconfig`, exports)
- [ ] Zod schema: `UserName`
- [ ] Zod schema: `AssessmentPhase` enum (includes `NAME_CAPTURE`)
- [ ] Zod schema: `TaskRecord`
- [ ] Zod schema: `CandidateActivity`
- [ ] Zod schema: `MatrixPayload`
- [ ] Zod schema: `MatrixAdjustRequest` (drag payload)
- [ ] Zod schema: `Recommendation`
- [ ] Zod schema: `OutcomeLog`
- [ ] Zod schema: `AssessmentState` (aggregate)
- [ ] Constants: horizon colors (hex), axis labels
- [ ] Export barrel `index.ts`
- [ ] Vitest: schema parse tests for fixture JSON files

#### 0.3 `packages/agent-prompts`

- [ ] Package scaffold
- [ ] `coaching/system.md` — persona, `userName` rule, tone
- [ ] `coaching/phases/name.md`
- [ ] `coaching/phases/role.md`
- [ ] `coaching/phases/priorities.md`
- [ ] `coaching/phases/tasks.md`
- [ ] `coaching/phases/scoring.md`
- [ ] `coaching/phases/recommendations.md`
- [ ] Placeholder prompts: orchestrator, graphing, feedback, aggregator
- [ ] Prompt version constant (`PROMPT_VERSION`)

#### 0.4 Database setup (`apps/api`)

- [ ] Choose ORM (Drizzle or Prisma) and install
- [ ] `DATABASE_URL` config loader with Zod validation
- [ ] Schema: `users` table
- [ ] Schema: `assessments` table (with `current_phase`)
- [ ] Schema: `assessment_context` table (with `user_name`)
- [ ] Schema: `tasks` table
- [ ] Schema: `matrix_adjustments` table
- [ ] Schema: `chat_messages` table (with `metadata` jsonb)
- [ ] Schema: `recommendations` table
- [ ] Schema: `outcome_logs` table
- [ ] Schema: `learning_hints` table
- [ ] Indexes per §6.4
- [ ] Initial migration generated and committed
- [ ] `pnpm db:migrate` script works locally
- [ ] Seed script: `scripts/seed-pilot-data.ts` (optional dev user)
- [ ] DB health check in `GET /health`

#### 0.5 `apps/api` — server shell

- [ ] Package scaffold (Fastify or Express)
- [ ] TypeScript build / tsx dev runner
- [ ] CORS config for local web origin
- [ ] Request logging middleware
- [ ] Global error handler
- [ ] `GET /health` (API + DB)
- [ ] Wire ORM client lifecycle (connect on boot, disconnect on shutdown)

#### 0.6 `apps/api` — repositories / services (stubs)

- [ ] `UserRepository` — get/update by id, update `name`
- [ ] `AssessmentRepository` — create, get, list by user, update phase/status
- [ ] `TaskRepository` — CRUD, update matrix coords
- [ ] `ChatMessageRepository` — append, list by assessment
- [ ] `MatrixAdjustmentRepository` — append audit row
- [ ] `RecommendationRepository` — create, list
- [ ] `OutcomeLogRepository` — create, list
- [ ] `LearningHintRepository` — create, list for user

#### 0.7 `apps/web` — shell

- [ ] Vite + React + TypeScript scaffold
- [ ] React Router routes (placeholder pages)
- [ ] API client module (base URL from env)
- [ ] Global layout (header, nav)
- [ ] Placeholder pages: Dashboard, Assessment, History
- [ ] Dev proxy to API or env-based API URL

#### 0.8 Cursor SDK smoke test

- [ ] Install `@cursor/sdk` in `apps/api`
- [ ] `scripts/sdk-smoke.ts`: `Agent.prompt` returns JSON
- [ ] Log `agentId` and `run.id` on success
- [ ] Document `CURSOR_API_KEY` setup in `.env.example`

**Phase 0 exit gate:** `pnpm dev` runs web + api; health OK; migration applied; SDK smoke passes.

---

### Phase 1 — Coaching interview (Week 2)

#### 1.1 Auth & user name

- [ ] Auth provider integration (magic link or Google OAuth)
- [ ] Session cookie or JWT strategy
- [ ] `GET /users/me` — returns user including `name`
- [ ] `PATCH /users/me` — update `name`
- [ ] Web: sign-in page
- [ ] Web: persist session across refresh

#### 1.2 Assessment CRUD + persistence

- [ ] `POST /assessments` — create quarter, status `NOT_STARTED`
- [ ] `GET /assessments` — list for current user (history prep)
- [ ] `GET /assessments/:id` — full snapshot (context, tasks, phase)
- [ ] `PATCH /assessments/:id` — update phase/status
- [ ] Web: Dashboard — list assessments + “Start new quarter”
- [ ] Web: resume in-progress assessment link

#### 1.3 Orchestrator agent

- [ ] `apps/api/src/agents/orchestrator/prompt.ts`
- [ ] State machine module with phase transitions
- [ ] `NAME_CAPTURE` as first transition from `NOT_STARTED`
- [ ] Validation: cannot advance without `userName` in context
- [ ] Hand-off payload includes `userName` for all agents
- [ ] `agentId` stored on `assessments` row on first create
- [ ] `Agent.create` + dispose via `await using`
- [ ] Log `run.id` per orchestrator step

#### 1.4 Coaching agent — NAME + interview phases

- [ ] `apps/api/src/agents/coaching/runner.ts`
- [ ] Load prompts from `packages/agent-prompts`
- [ ] Inject `userName` into system prompt on every run
- [ ] Phase `NAME_CAPTURE`: ask name, parse response, call `PATCH /users/me` path via service
- [ ] Persist `user_name` on `assessment_context`
- [ ] Phase `ROLE_CAPTURE` prompt + persist role/seniority
- [ ] Phase `PRIORITIES_CAPTURE` prompt + persist priorities jsonb
- [ ] Phase `TASK_COLLECTION` prompt (coordinates with manual tasks)
- [ ] Phase `TASK_SCORING` prompt — horizon, strategic-ness, relevance per task
- [ ] Zod validate Coaching JSON outputs; one repair retry
- [ ] Append all messages to `chat_messages` with phase + metadata

#### 1.5 Data Aggregator (manual stub)

- [ ] `manual.ts` — normalize manual tasks to `CandidateActivity`
- [ ] Aggregator prompt (minimal) for validation nudges
- [ ] Orchestrator calls aggregator when tasks added manually

#### 1.6 Manual task entry

- [ ] `POST /assessments/:id/tasks` — create
- [ ] `PATCH /assessments/:id/tasks/:taskId` — update
- [ ] `DELETE /assessments/:id/tasks/:taskId` — delete
- [ ] Web: `TaskListEditor` component
- [ ] Web: side panel on Assessment page
- [ ] Tasks persist immediately on save
- [ ] New tasks visible to Coaching on next message

#### 1.7 WebSocket chat UI

- [ ] `WS /assessments/:id/chat` endpoint
- [ ] Authenticate WebSocket connection
- [ ] Stream assistant tokens from Coaching agent
- [ ] Send user messages; persist before agent run
- [ ] Web: `CoachingChat` component
- [ ] Web: phase indicator (shows `NAME_CAPTURE` first)
- [ ] Web: connection status / reconnect handling
- [ ] Load historical messages from DB on page open

#### 1.8 Resume assessment

- [ ] Restore `current_phase` on load
- [ ] `Agent.resume` when `agent_id` present
- [ ] User can close browser and continue later with same chat history

**Phase 1 exit gate:** User completes name → role → priorities → tasks → scoring; all data in PostgreSQL; resume works.

---

### Phase 2 — Matrix, drag, review (Week 3)

#### 2.1 Matrix service (API)

- [ ] `apps/api/src/services/matrix.ts`
- [ ] Normalize scores to 0–1 axis coordinates
- [ ] Deterministic jitter for overlapping points
- [ ] `pixelToNormalized` / `normalizedToPixel` helpers (shared export for web)
- [ ] Horizon → color mapping from shared constants
- [ ] Build `MatrixPayload` from `tasks` rows
- [ ] Respect `user_adjusted` coordinates from DB

#### 2.2 Graphing agent

- [ ] `apps/api/src/agents/graphing/prompt.ts`
- [ ] Include `userName` in prompt
- [ ] Validate task placements vs Coaching scores
- [ ] Return `MatrixPayload` JSON
- [ ] Orchestrator triggers after `TASK_SCORING` complete
- [ ] Write initial `matrix_x`, `matrix_y` to `tasks` table

#### 2.3 Matrix API

- [ ] `GET /assessments/:id/matrix` — current `MatrixPayload`
- [ ] `POST /assessments/:id/matrix/adjust` — single task drag payload
- [ ] Validate body with `MatrixAdjustRequest` Zod schema
- [ ] Update `tasks.matrix_x`, `matrix_y`, `user_adjusted = true`
- [ ] Insert `matrix_adjustments` audit row (`source = drag`)
- [ ] Return updated `MatrixPayload`

#### 2.4 MatrixChart UI — static render

- [ ] `apps/web/src/components/MatrixChart.tsx`
- [ ] Render axes: Strategic-ness (X), Relevance (Y)
- [ ] Scatter markers with horizon colors + legend
- [ ] Tooltips: task title, horizon, scores
- [ ] Quadrant background gradient (optional)
- [ ] Live update when tasks scored (WebSocket or poll)

#### 2.5 MatrixChart UI — interactive drag (high priority)

- [ ] Enable drag only in `MATRIX_REVIEW` (and reflection mode on history)
- [ ] Pointer drag on markers with live position feedback
- [ ] Clamp to plot bounds
- [ ] On drop: call `POST /matrix/adjust` with task id + new x/y
- [ ] Optimistic UI update; rollback on failure
- [ ] Visual affordance: cursor/grab state, selected marker highlight
- [ ] Zoom/pan for 15+ tasks
- [ ] Accessibility: keyboard nudge alternative (arrow keys adjust position)

#### 2.6 Matrix review phase (chat + drag)

- [ ] Orchestrator enters `MATRIX_REVIEW` after graphing
- [ ] Coaching prompts user to review matrix (uses `userName`)
- [ ] Chat-based relative adjustments update coords + audit (`source = chat`)
- [ ] Feedback agent stub: “Are you satisfied with the matrix?”
- [ ] Gate: user confirms before `RECOMMENDATIONS`

#### 2.7 Feedback agent (review subset)

- [ ] `apps/api/src/agents/feedback/prompt.ts` — matrix satisfaction
- [ ] Accept drag + chat adjustment narratives
- [ ] Persist learning hints when user explains why they moved items

**Phase 2 exit gate:** Matrix renders with correct colors; user can drag tasks; positions persist; audit log written; review gate works.

---

### Phase 3 — Recommendations, outcomes, history (Week 4)

#### 3.1 Recommendations

- [ ] Coaching `RECOMMENDATIONS` phase prompt
- [ ] Generate `Recommendation[]` from matrix quadrants + role
- [ ] Persist to `recommendations` table
- [ ] Web: `RecommendationCard` list on Assessment page
- [ ] Delegation / automation template text
- [ ] Copy-to-clipboard on cards
- [ ] Link each recommendation to matrix task marker

#### 3.2 Outcomes & feedback loop

- [ ] `POST /assessments/:id/outcomes` endpoint
- [ ] Web: `OutcomePicker` per recommendation
- [ ] Statuses: offloaded, automated, ignored, in_progress, completed
- [ ] Feedback agent: outcome discussion phase
- [ ] `learning_hints` rows from Feedback agent output
- [ ] `apps/api/src/services/learning-context.ts` — aggregate hints for user

#### 3.3 Complete assessment

- [ ] Transition to `COMPLETE` status; set `completed_at`
- [ ] Orchestrator `FEEDBACK_LOOP` → `COMPLETE`
- [ ] Dashboard shows completed quarter badge

#### 3.4 History & future review

- [ ] Web: `AssessmentHistoryList` on Dashboard / History page
- [ ] `GET /assessments` drives list (quarter, status, dates)
- [ ] Web: `AssessmentReviewView` for completed assessments
- [ ] Read-only chat replay from `chat_messages`
- [ ] Matrix from DB with drag enabled for personal reflection (still persisted if adjusted)
- [ ] Tasks, recommendations, outcomes sections on review page
- [ ] `GET /assessments/:id/export` — full JSON download

#### 3.5 Next-quarter context

- [ ] On new assessment create: load `learning_hints` into Coaching system context
- [ ] Include prior quarter summary (tasks offloaded, matrix patterns)

**Phase 3 exit gate:** Full quarterly loop complete; history page shows past assessments with full replay from DB.

---

### Phase 4 — Pilot hardening (Week 5)

#### 4.1 Reliability

- [ ] Agent retry policy (startup vs run failure per SDK skill)
- [ ] Rate limiting on chat WebSocket / API
- [ ] Graceful degradation message if agent unavailable
- [ ] Transaction boundaries: task + message writes consistent

#### 4.2 Security

- [ ] User can only access own assessments (authorization middleware)
- [ ] `CURSOR_API_KEY` never in client bundle
- [ ] Session secret rotation documented
- [ ] HTTPS on staging

#### 4.3 Observability

- [ ] Structured logs: `assessment_id`, `agent_id`, `run_id`, phase
- [ ] Error tracking hook (optional: Sentry)

#### 4.4 Pilot ops

- [ ] `docs/pilot-guide.md` — facilitator script
- [ ] `GET /assessments/:id/export` verified for facilitator workflow
- [ ] Anonymized metrics query or export script
- [ ] User data delete request procedure documented

#### 4.5 Deploy

- [ ] Staging PostgreSQL provisioned (managed provider)
- [ ] API deployed with `DATABASE_URL`, secrets
- [ ] Web deployed (static + env for API URL)
- [ ] `pnpm db:migrate` on deploy
- [ ] Daily DB backup configured
- [ ] Smoke test against staging URL

#### 4.6 Automated checks (pre-pilot)

- [ ] Vitest: matrix coordinate + color tests
- [ ] Vitest: API assessment CRUD smoke
- [ ] `pnpm agents:test`: 3 golden scenarios (name personalization included)
- [ ] Manual: run pilot Script A on staging

**Phase 4 exit gate:** 3–8 pilot users onboarded on staging; backups running; checklist through Phase 3 complete.

---

### Phase 5 — External integrations (post-MVP)

- [ ] Google Calendar OAuth + nudge pipeline
- [ ] Slack OAuth + activity signals
- [ ] Email (Gmail/Outlook) heuristics
- [ ] OAuth connection management UI
- [ ] Token storage (encrypted) in DB
- [ ] Privacy/consent flows
- [ ] Data retention policy implementation
- [ ] Aggregator agent full prompt (non-stub)

---

### Phase 6 — Pilot execution & evaluation

#### 6.1 Pilot prep

- [ ] Recruit 3–8 participants
- [ ] Consent / data use email sent
- [ ] Kickoff scheduled (30 min)
- [ ] Staging accounts created

#### 6.2 During pilot (2 weeks)

- [ ] Script A executed by each user (or facilitator notes)
- [ ] Script B edge cases covered (≥2 users)
- [ ] Script C facilitator observations recorded
- [ ] Track: completion rate, time per phase, drag usage count
- [ ] Track: name capture success (agents used name in ≥80% assistant msgs after capture)

#### 6.3 Pilot exit

- [ ] ≥5 users complete full cycle
- [ ] No open P0 bugs
- [ ] Qualitative themes doc (5–10 bullets)
- [ ] Go/no-go for Calendar/Slack (Phase 5)

---

## 8. Build agent assignments

This section defines how to parallelize implementation across **Cursor build agents** (developers/agents that write code) while preserving the **runtime agent** architecture in §4. Build agents are scoped by file ownership, execution waves, and mapping to the §7 checklist.

### 8.1 Runtime vs build agents

| Kind | Agents | When they run |
|------|--------|---------------|
| **Runtime agents** | Orchestrator, Coaching & Interaction, Data Aggregator, Graphing, Feedback & Learning | During user assessment — LLM reasoning, interview flow, scoring, matrix validation, outcome logging |
| **Build agents** | Foundation, Coaching, Aggregator, GraphingLLM, MatrixPlatform, Feedback, Integration, WebApp, Hardening | During implementation — code, prompts, tests, deploy |

**Notes:**

- **Graphing** (runtime) is split across two build agents: **GraphingLLM** (prompt + runner) and **MatrixPlatform** (deterministic matrix service + UI).
- **Orchestrator** (runtime) is implemented by the **Integration** build agent after shared contracts and agent stubs exist.

### 8.2 Build agent roster

| Build agent | Runtime / scope | Primary ownership | §7 phases |
|-------------|-----------------|-------------------|-----------|
| **Foundation** | Shared platform | Monorepo, `packages/shared`, DB schema/migrations, API shell, SDK smoke | Phase 0 (0.1–0.8) |
| **Coaching** | Coaching & Interaction | `packages/agent-prompts/coaching/*`, `apps/api/src/agents/coaching/*`, NAME→scoring golden tests | 1.4, 3.1 |
| **Aggregator** | Data Aggregator | `apps/api/src/agents/aggregator/*`, `CandidateActivity`, manual stub | 1.5 |
| **GraphingLLM** | Graphing (LLM slice) | `apps/api/src/agents/graphing/prompt.ts`, graphing runner, fixture I/O tests | 2.2 |
| **MatrixPlatform** | Graphing (deterministic + UI) | `apps/api/src/services/matrix.ts`, matrix API routes, `matrix_adjustments`, `apps/web/src/components/MatrixChart.tsx` | 2.1, 2.3–2.5 |
| **Feedback** | Feedback & Learning | `apps/api/src/agents/feedback/*`, `learning_hints`, `learning-context.ts` | 2.7, 3.2 |
| **Integration** | Orchestrator | `apps/api/src/agents/orchestrator/*`, state machine, WebSocket chat wiring, `Agent.create`/`resume`, cross-agent hand-offs | 1.3, 1.7 (API/WS), 2.6, 3.3 |
| **WebApp** | Web UX | `apps/web/*` (Dashboard, chat UI, task editor, history/review) | 0.7, 1.1–1.2, 1.6, 1.7 (UI), 3.4 |
| **Hardening** | Ops / pilot | Auth hardening, deploy, `docs/pilot-guide.md`, staging smoke | 4.1–4.6, 6.1–6.3 |

### 8.3 Execution waves

```mermaid
flowchart LR
    subgraph wave0 [Wave0_Foundation]
        Foundation[FoundationAgent]
    end
    subgraph wave1 [Wave1_Parallel]
        Coaching[CoachingAgent]
        WebApp[WebAppAgent]
        MatrixPlatform[MatrixPlatformAgent]
    end
    subgraph wave2 [Wave2_Parallel]
        Aggregator[AggregatorAgent]
        GraphingLLM[GraphingLLMAgent]
    end
    subgraph wave3 [Wave3_Integration]
        Integration[IntegrationAgent]
        Feedback[FeedbackAgent]
    end
    subgraph wave4 [Wave4_Ship]
        Hardening[HardeningAgent]
    end
    Foundation --> Coaching
    Foundation --> WebApp
    Foundation --> MatrixPlatform
    Coaching --> GraphingLLM
    MatrixPlatform --> Integration
    Coaching --> Integration
    Aggregator --> Integration
    GraphingLLM --> Integration
    Integration --> Feedback
    Feedback --> Hardening
    WebApp --> Hardening
```

**Wave summary:**

- **Wave 0** — Single Foundation agent; gate: Phase 0 exit (schemas committed, DB migrated, health OK)
- **Wave 1** — Coaching + WebApp + MatrixPlatform in parallel against frozen `packages/shared` contracts
- **Wave 2** — Aggregator + GraphingLLM (fixtures only; no orchestrator required)
- **Wave 3** — Integration wires runtime flow; Feedback completes review/outcomes loop
- **Wave 4** — Hardening + pilot execution (Phase 4 + Phase 6)

**Do not** start five runtime-mapped build agents in parallel before Wave 0 completes.

### 8.4 File ownership (do-not-touch rules)

**Shared — no edits without coordination:**

| Path | Owner |
|------|-------|
| `packages/shared/` | Foundation (others consume only) |
| `apps/api/src/agents/orchestrator/` | Integration |
| Root `package.json`, `pnpm-workspace.yaml`, workspace TS/ESLint config | Foundation |

**Per build agent:**

| Build agent | Allowed paths | Forbidden paths (without owner approval) |
|-------------|---------------|------------------------------------------|
| **Foundation** | Root workspace config, `packages/shared/**`, `packages/agent-prompts/` scaffold, `apps/api/src/db/**`, API server shell (`routes/`, `GET /health`), `scripts/sdk-smoke.ts`, `.env.example` | `apps/api/src/agents/**` implementations, `apps/web/**` feature code |
| **Coaching** | `packages/agent-prompts/coaching/**`, `apps/api/src/agents/coaching/**`, coaching golden tests | `orchestrator/`, `aggregator/`, `graphing/`, `feedback/`, `packages/shared/` |
| **Aggregator** | `apps/api/src/agents/aggregator/**`, aggregator fixture tests | `orchestrator/`, `coaching/`, `packages/shared/`, `apps/web/**` |
| **GraphingLLM** | `apps/api/src/agents/graphing/**` (prompt + runner), graphing fixture tests | `services/matrix.ts`, matrix API routes, `MatrixChart.tsx`, `orchestrator/` |
| **MatrixPlatform** | `apps/api/src/services/matrix.ts`, matrix-related API routes, `apps/web/src/components/MatrixChart.tsx` | `agents/graphing/prompt.ts`, `orchestrator/`, `packages/shared/` |
| **Feedback** | `apps/api/src/agents/feedback/**`, `apps/api/src/services/learning-context.ts`, outcome/learning tests | `orchestrator/` (except Integration-coordinated stubs), `coaching/` prompts |
| **Integration** | `apps/api/src/agents/orchestrator/**`, WebSocket chat endpoint wiring, cross-agent hand-off glue | Individual agent prompt directories (`coaching/`, `graphing/`, etc.), `MatrixChart.tsx` |
| **WebApp** | `apps/web/**` | `apps/api/**`, `packages/shared/**`, `packages/agent-prompts/**` |
| **Hardening** | Auth middleware hardening, deploy configs, `docs/pilot-guide.md`, staging smoke scripts, CI checks | Core agent logic (unless P0 bugfix coordinated with owner) |

### 8.5 Operating rules for multi-agent builds

1. **Contract-first** — Use frozen Zod types from `packages/shared`; propose schema changes only through Foundation.
2. **File ownership** — One build agent per directory slice; do not edit another agent’s forbidden paths.
3. **Stub before integrate** — Each agent slice passes `pnpm agents:test` fixtures before Integration wires the Orchestrator.
4. **One integrator** — Integration build agent owns the state machine and all cross-agent hand-offs.
5. **Branch/PR per build agent** — Small scoped PRs aligned to wave boundaries; merge Foundation before Wave 1.
6. **Brief per agent** — Each build agent gets a brief (§8.7) with scope, allowed paths, acceptance criteria, and explicit exclusions.

### 8.6 Mapping build agents to §7 checklist

Compact reference for which §7 subsections each build agent checks off:

| Build agent | §7 subsection IDs |
|-------------|-------------------|
| **Foundation** | 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8 |
| **Coaching** | 1.4, 3.1, 3.5 |
| **Aggregator** | 1.5 |
| **GraphingLLM** | 2.2 |
| **MatrixPlatform** | 2.1, 2.3, 2.4, 2.5 |
| **Feedback** | 2.7, 3.2 |
| **Integration** | 1.3, 1.7 (API/WS), 1.8, 2.6, 3.3 |
| **WebApp** | 0.7, 1.1, 1.2, 1.6, 1.7 (UI), 3.4 |
| **Hardening** | 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 6.1, 6.2, 6.3 |

*Foundation owns shared scaffolding in 0.7 (Vite shell); WebApp owns feature UI work in the same subsection.*

### 8.7 Cursor agent brief template

Create one brief per build agent at `docs/build-agent-briefs/<agent-name>.md`:

```markdown
# <Build agent name> — Cursor build brief

## Mission
<One sentence: what this agent delivers and which runtime agent it implements.>

## Allowed file paths
- <path/glob>
- ...

## Forbidden file paths
- <path/glob>
- ...

## Input / output contracts
- Link to Zod schemas in `packages/shared/src/` (e.g. `TaskRecord`, `MatrixPayload`)
- Link to relevant §4 agent spec subsection

## Acceptance criteria
- [ ] <Exit gate from §7 — cite subsection IDs>
- [ ] Tests: `<command>` passes
- [ ] No edits outside allowed paths

## Dependencies (must complete before starting)
- Wave: <0–4>
- Requires: <e.g. Foundation Phase 0 exit, frozen `packages/shared`>

## Test commands before marking done
pnpm test --filter <package>
pnpm agents:test -- <scenario>
```

### 8.8 Optional starter brief files

When execution begins, create these briefs (not required for planning):

- `docs/build-agent-briefs/foundation.md`
- `docs/build-agent-briefs/coaching.md`
- `docs/build-agent-briefs/aggregator.md`
- `docs/build-agent-briefs/graphing-llm.md`
- `docs/build-agent-briefs/matrix-platform.md`
- `docs/build-agent-briefs/feedback.md`
- `docs/build-agent-briefs/integration.md`
- `docs/build-agent-briefs/web-app.md`
- `docs/build-agent-briefs/hardening.md`

---

## 9. Agent development workflow

### Prompt versioning

- Store prompts in `packages/agent-prompts/` with semver or date tags.
- Each agent run logs `prompt_version` in `chat_messages` metadata.

### SDK configuration (TypeScript)

```typescript
import { Agent } from "@cursor/sdk";

await using agent = await Agent.create({
  apiKey: process.env.CURSOR_API_KEY!,
  model: { id: "composer-2.5" },
  local: { cwd: process.cwd(), settingSources: [] },
});
```

- Use **local** runtime for dev (API server cwd includes prompts and schemas).
- Consider **cloud** runtime only for long-running batch evals against cloned repo.

### Structured output enforcement

1. Define Zod schema in `packages/shared`.
2. Prompt requires JSON matching schema.
3. API validates; on failure, one repair pass with schema errors in prompt.
4. Matrix coordinates computed in code when possible (deterministic).

### Local dev loop

```bash
pnpm dev          # web + api concurrently
pnpm agents:test  # run scripted agent scenarios against fixtures
```

---

## 10. Testing strategy

### 10.1 MVP focus: pilot with real users

Per your direction, **automated test suites are secondary** to a structured real-user pilot. PLAN still defines lightweight automation to keep agents stable during pilot.

### 10.2 Pilot design

| Item | Detail |
|------|--------|
| **Cohort** | 3–8 high-value employees (mix of roles/seniority) |
| **Duration** | 2 weeks active + 1 week follow-up for outcomes |
| **Facilitation** | 30-min kickoff; async completion; optional 15-min debrief |
| **Data** | Manual task entry only; users describe real work |
| **Consent** | Clear data use statement; export/delete on request |

### 10.3 Pilot scripts (human-driven)

**Script A — Happy path (45–60 min)**

1. Sign in; start `2026-Q2` assessment.
2. Provide name when asked; confirm coach uses it in follow-up messages.
3. Describe role and seniority.
4. Describe quarterly priorities (no external OKR system).
5. Enter 8–12 real tasks manually.
6. Answer coaching prompts for horizon, strategic-ness, relevance.
7. Review matrix; **drag at least two tasks** to new positions; confirm positions saved after refresh.
8. Optionally request one additional adjustment via chat.
9. Confirm matrix; read recommendations.
10. Log outcomes for each recommendation.
11. Return next day; resume and verify all data persisted (chat, matrix, tasks).
12. Open History; review completed assessment read-only from database.

**Script B — Edge cases**

- User with only 2 tasks (sparse matrix).
- User with 25+ tasks (overlap, readability).
- User abandons mid-assessment and resumes after 3 days.
- User rejects all recommendations (all `ignored`).

**Script C — Facilitator observation**

- Note confusion points in chat phases.
- Time per phase.
- Qualitative: “Did the matrix change how you think about your week?”

### 10.4 Pilot metrics

| Metric | Target (pilot) |
|--------|----------------|
| Completion rate | ≥ 70% of started assessments |
| Time to complete | ≤ 60 min median |
| Matrix drag adjustments | ≥ 2 drags per user (shows interactive review value) |
| Name personalization | Coach uses name in ≥80% of post-capture assistant messages |
| Outcome logging | ≥ 50% of recommendations tagged |
| NPS / satisfaction | ≥ 30 (informal survey) |

### 10.5 Lightweight automated checks (support pilot, not gate)

| Layer | What | Tool |
|-------|------|------|
| Schemas | Zod parse of fixture agent outputs | Vitest |
| Matrix | Coordinate + color mapping | Vitest |
| API | Assessment CRUD smoke | Vitest + supertest |
| Agents | 3 golden scenarios (fixture user transcripts) | `pnpm agents:test` — score JSON validity, phase order |
| Manual | Pre-pilot checklist | `docs/pilot-guide.md` |

**Golden scenarios (agent harness):**

1. **IC Engineer** — priorities + 10 tasks → valid `TaskRecord[]`.
2. **Director** — high delegation candidates in wrong quadrant.
3. **Return user** — learning hints from prior quarter injected into prompt.

### 10.6 Pilot exit criteria

- [ ] ≥ 5 users complete full cycle (matrix + recommendations + outcomes).
- [ ] No P0 bugs (data loss, auth leak, blocked assessment).
- [ ] Qualitative themes documented (5–10 bullets).
- [ ] Go/no-go decision for Calendar/Slack Phase 5.

---

## 11. Risks & mitigations

| Risk | Mitigation |
|------|------------|
| Multi-agent merge conflicts | Contract-first shared types (§8.5.1); file ownership per directory (§8.5.2); stub-before-integrate (§8.5.3); one Integration owner for orchestrator (§8.5.4); scoped PRs per build agent (§8.5.5); brief with explicit exclusions (§8.5.6) |
| LLM JSON drift | Zod validation + repair pass; deterministic matrix math in code |
| Coaching feels generic | Name + role/priorities context; learning hints from prior quarter |
| Matrix overcrowding | Jitter, filtering by horizon, zoom/pan |
| Drag position lost on refresh | Persist on drop to PostgreSQL; optimistic UI with rollback |
| History view stale | All reads from DB; no agent re-run for completed assessments |
| SDK local runtime coupling | API server owns SDK; horizontal scale later via job queue + cloud agents |
| Pilot dropout | Email nudges, save progress, ≤ 60 min target |
| Privacy (future integrations) | MVP manual-only; consent-first design for Phase 5 |

---

## 12. Open questions (post-MVP)

1. Multi-tenant org model vs single-user pilot accounts?
2. HRIS/OKR system integration priority after Calendar/Slack?
3. Manager rollup view (aggregated team matrices) — out of scope for v1?
4. Notification cadence for quarterly reminder (email, Slack bot)?

---

## 13. Immediate next steps

1. **Assign build agents per §8** — start **Wave 0 (Foundation)** before any parallel Wave 1 work.
2. **Bootstrap monorepo** per §3 structure (checklist §7 Phase 0.1).
3. **Provision PostgreSQL** locally + document staging provider (checklist §7 Phase 0.4).
4. **Implement `packages/shared` schemas** including `NAME_CAPTURE` phase and `MatrixAdjustRequest` (§7 Phase 0.2).
5. **Build Orchestrator + Coaching agents** with name-first interview (§7 Phase 1.3–1.4).
6. **Ship chat UI + manual task entry** with DB persistence (§7 Phase 1.6–1.7).
7. **Implement draggable MatrixChart** with audit persistence (§7 Phase 2.5).
8. **Ship History / Review page** reading from DB (§7 Phase 3.4).
9. **Write `docs/pilot-guide.md`** — facilitator script from §10.3.
10. **Recruit pilot cohort** — target start after Phase 4 (Week 5).

Track all substeps in **§7 Master implementation checklist**.

---

## Appendix A — Agent prompt checklist

Each agent `SKILL.md` or `system.md` must include:

- [ ] Role and boundaries (what it does *not* do)
- [ ] `userName` injection rule (use name naturally, not every sentence)
- [ ] Input JSON schema reference
- [ ] Output JSON schema reference
- [ ] Phase-specific instructions
- [ ] Examples (1–2 few-shot per phase, with sample name)
- [ ] Tone guidelines (reflective coaching)
- [ ] Error handling (ask clarifying question vs guess)

## Appendix B — Horizon & quadrant coaching heuristics

| Quadrant (Strategic × Relevance) | Typical coaching action |
|----------------------------------|-------------------------|
| High strategic, high relevance | Protect time; deep work |
| High strategic, low relevance | Delegate with clear brief; you retain accountability |
| Low strategic, high relevance | Often “organizational glue” — batch, automate, or delegate |
| Low strategic, low relevance | Strong delegate/automate candidate |

Use these in Coaching recommendations phase; Graphing agent may annotate quadrants in `MatrixPayload` metadata for UI hints.
