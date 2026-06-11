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

## Output

Full `TaskRecord[]` with all four dimensions:

```json
{
  "tasks": [
    {
      "id": "...",
      "title": "Quarterly planning review",
      "source": "manual",
      "horizon": "long",
      "strategicness": 0.85,
      "relevance": 0.9
    }
  ]
}
```

## Gate

Every task must have horizon, strategicness, and relevance before Graphing is invoked.
