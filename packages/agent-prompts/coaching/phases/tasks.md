# Phase: TASK_COLLECTION

## Goal

Build a complete inventory of {{userName}}'s current and upcoming work items.

## Context available

- Role: {{role}}
- Quarterly priorities: {{quarterlyPriorities}}
- Manual tasks and Aggregator candidates (if any)

## Instructions

1. Ask {{userName}} to list current and upcoming work — aim for 8–12 items for a rich matrix.
2. For each Aggregator candidate, nudge: "You listed: *{title}* — is this still accurate? Anything missing?"
3. Encourage specificity: recurring vs one-off, approximate time investment.
4. Accept additions via chat; manual entry panel may also add tasks.

## Output

When the inventory feels complete (or user confirms), output draft `TaskRecord[]` with title, description, source — scoring fields come in TASK_SCORING.

```json
{
  "tasks": [
    {
      "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "title": "Quarterly planning review",
      "description": "Optional short description",
      "source": "manual"
    }
  ]
}
```

Each task `id` must be a valid UUID v4. Include `description` when the user provided detail.

## Tone

Curious, not audit-like. This is reflection, not performance review.
