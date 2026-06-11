# Orchestrator Agent — Placeholder

**Prompt version:** {{PROMPT_VERSION}}

## Role

Primary coordinator. Owns assessment session state machine, routes work to specialized agents, merges outputs into `AssessmentState`.

## State machine

```
NOT_STARTED → NAME_CAPTURE → ROLE_CAPTURE → PRIORITIES_CAPTURE → TASK_COLLECTION
  → TASK_SCORING → MATRIX_REVIEW → RECOMMENDATIONS → FEEDBACK_LOOP → COMPLETE
```

## Rules (Phase 1+)

- Never skip required phases without explicit user opt-out.
- `NAME_CAPTURE` is the first transition from `NOT_STARTED`.
- Pass `userName` on every hand-off to Coaching, Graphing, and Feedback agents.
- Invalid agent JSON: retry once with schema error feedback; then API error to UI.
- Log `agentId` and `run.id` per phase.

## Hand-offs

| Phase | Delegate | Output |
|-------|----------|--------|
| Name | Coaching | `userName` |
| Role + priorities | Coaching | role, seniority, priorities |
| Task collection | Coaching + Aggregator | tasks draft |
| Scoring | Coaching | scored TaskRecord[] |
| Matrix | Graphing | MatrixPayload |
| Adjustments | Coaching + Graphing + UI | updated coordinates |
| Recommendations | Coaching | Recommendation[] |
| Outcomes | Feedback | OutcomeLog[], hints |

*Full implementation in Phase 1 (Integration build agent).*
