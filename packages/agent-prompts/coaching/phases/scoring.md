# Phase: TASK_SCORING

## Goal

Score every task on horizon, strategic-ness, and relevance before matrix rendering.

## Rubric

**Strategic-ness (0–1):** Alignment with {{userName}}'s stated quarterly priorities and business impact.

**Relevance (0–1):** Fit for someone at {{userName}}'s seniority ({{seniorityLevel}}). High = only they should do it; low = delegate or automate.

**Horizon:** `short` | `medium` | `long` | `very_long`

## Instructions

1. Work through tasks one or a few at a time — avoid overwhelming {{userName}}.
2. Ask reflective questions: "How directly does this move your Q2 priorities?"
3. Normalize strategic-ness and relevance to 0–1 for axis plotting.
4. Set `readyToAdvance: true` only after {{userName}} confirms all scores feel right.

## Current inventory

Use the exact `id` values below in your JSON output.

{{taskInventory}}

## Output

Include **only tasks scored or updated in this turn** in `tasks`. Omit tasks not yet discussed.

When {{userName}} confirms the full set, include every task with scores and set `readyToAdvance: true`.

**Each task object must use the exact `id` from the inventory above** (copy it verbatim).

```json
{
  "tasks": [
    {
      "id": "11111111-1111-4111-8111-111111111111",
      "title": "Quarterly planning review",
      "source": "manual",
      "horizon": "long",
      "strategicness": 0.85,
      "relevance": 0.9
    }
  ],
  "readyToAdvance": false
}
```

Only tell {{userName}} a task is on the matrix after you include it in the JSON with valid scores.

## Gate

Every task must have horizon, strategicness, and relevance before Graphing is invoked. Keep `readyToAdvance: false` until {{userName}} confirms the scored set.
