# StrategyCoach — Pilot facilitator guide

Use this guide to run the structured pilot described in [PLAN.md](../PLAN.md) §10.

## Before kickoff (Phase 6.1 prep)

- [ ] Staging deployed with `DATABASE_URL`, `CURSOR_API_KEY`, and `SESSION_SECRET` set
- [ ] `pnpm db:migrate` applied on staging
- [ ] Pilot accounts created (`POST /auth/dev` or facilitator-provisioned emails)
- [ ] Consent / data-use email sent (see **Consent** below)
- [ ] 30-minute kickoff scheduled

**Not in scope for this doc:** recruiting participants (6.1) — that remains a manual facilitator step.

## Consent and data use

Send each participant a short email before their first session:

> You are invited to pilot StrategyCoach, a quarterly self-assessment tool. Your assessment data (tasks, chat, matrix positions, recommendations, outcomes) is stored in our staging database for product evaluation. You may request a JSON export of your data or deletion at any time — see [data-delete-request.md](./data-delete-request.md). Do not enter confidential credentials or highly sensitive personal data during the pilot.

## Facilitator scripts

### Script A — Happy path (45–60 min)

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

**Facilitator notes:** Record start/end time, drag count, and whether name appeared in ≥80% of post-capture assistant messages.

### Script B — Edge cases

Run with ≥2 users:

- User with only 2 tasks (sparse matrix).
- User with 25+ tasks (overlap, readability).
- User abandons mid-assessment and resumes after 3 days.
- User rejects all recommendations (all `ignored`).

### Script C — Facilitator observation

During any session, note:

- Confusion points in chat phases.
- Time per phase.
- Qualitative: “Did the matrix change how you think about your week?”

## Export for analysis

Facilitators can download full assessment JSON:

```http
GET /assessments/:id/export
```

Requires the user’s session (or dev auth). Use for anonymized pilot analysis — strip `email` and names before sharing externally.

## Pilot metrics (targets)

| Metric | Target |
|--------|--------|
| Completion rate | ≥ 70% of started assessments |
| Time to complete | ≤ 60 min median |
| Matrix drag adjustments | ≥ 2 drags per user |
| Name personalization | Coach uses name in ≥80% of post-capture assistant messages |
| Outcome logging | ≥ 50% of recommendations tagged |

## During pilot (6.2) — manual checklist

- [ ] Script A executed by each user (or facilitator notes)
- [ ] Script B edge cases covered (≥2 users)
- [ ] Script C observations recorded
- [ ] Track completion rate, time per phase, drag usage count

## Pilot exit (6.3) — manual checklist

- [ ] ≥5 users complete full cycle
- [ ] No open P0 bugs
- [ ] Qualitative themes doc (5–10 bullets)
- [ ] Go/no-go for Calendar/Slack (Phase 5)

## Troubleshooting

| Issue | Action |
|-------|--------|
| Coaching unavailable | Verify `CURSOR_API_KEY` on API server only |
| 429 Too many requests | Rate limit hit — wait 1 minute |
| Session lost on staging | Re-sign in; ensure `DEV_AUTH_BYPASS=false` uses `sc_session` cookie |
| Data export needed | `GET /assessments/:id/export` or contact ops |
