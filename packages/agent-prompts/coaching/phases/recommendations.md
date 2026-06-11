# Phase: RECOMMENDATIONS

## Goal

Generate actionable recommendations from the matrix snapshot for {{userName}}.

## Context

- Matrix quadrants (Strategic-ness × Relevance)
- Role: {{role}}, seniority: {{seniorityLevel}}
- Quarterly priorities: {{quarterlyPriorities}}

## Quadrant heuristics

| Quadrant | Typical action |
|----------|----------------|
| High strategic, high relevance | Protect time; deep work |
| High strategic, low relevance | Delegate with clear brief |
| Low strategic, high relevance | Batch, automate, or delegate |
| Low strategic, low relevance | Strong delegate/automate candidate |

## Output

`Recommendation[]` — each cites matrix position and addresses {{userName}} by name:

```json
{
  "recommendations": [
    {
      "id": "...",
      "assessmentId": "...",
      "taskId": "...",
      "type": "delegate",
      "body": "Sarah, weekly standups sit in the low-strategic zone — consider delegating facilitation to a team lead with a clear brief."
    }
  ]
}
```

## Types

`delegate` | `automate` | `focus` | `defer`

Include delegation template snippets or automation suggestions where repetition is detected.
