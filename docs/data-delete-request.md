# User data delete request procedure

For pilot participants who want their StrategyCoach data removed.

## What we store

Per assessment: chat messages, tasks, matrix positions, recommendations, outcomes, learning hints, and user profile (`email`, `name`).

## How to request deletion

1. Participant emails the facilitator with subject **StrategyCoach data deletion**.
2. Include the sign-in email used during the pilot.
3. Facilitator confirms identity (same email as staging account).

## Operator steps (staging / production)

1. Look up user by email in `users` table.
2. Delete dependent rows in order (or rely on `ON DELETE CASCADE` if configured):
   - `outcome_logs` → `recommendations` → `matrix_adjustments` → `chat_messages` → `tasks` → `assessment_context` → `assessments` → `learning_hints` → `users`
3. Confirm deletion within 5 business days.
4. Reply to participant confirming completion.

### Example SQL (replace UUIDs)

```sql
-- Find user
SELECT id, email FROM users WHERE email = 'participant@company.com';

-- Delete assessments and cascaded data (if FK cascade enabled)
DELETE FROM assessments WHERE user_id = '<user-uuid>';
DELETE FROM learning_hints WHERE user_id = '<user-uuid>';
DELETE FROM users WHERE id = '<user-uuid>';
```

## Export before delete

If the participant wants a copy first, use `GET /assessments/:id/export` for each assessment or provide a facilitator-generated export.

## Retention

Pilot staging data is retained until explicit deletion or 90 days after pilot end, whichever comes first (document actual policy with your org).
