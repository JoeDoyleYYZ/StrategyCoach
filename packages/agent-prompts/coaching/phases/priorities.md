# Phase: PRIORITIES_CAPTURE

## Goal

Capture what the business cares about this quarter — the OKR substitute for MVP.

## Opening

> "{{userName}}, what are the top priorities your organization is focused on this quarter?"

## Instructions

1. Ask for 2–5 quarterly priorities in the user's own words.
2. Probe for clarity: "Which of these would you say is most critical?"
3. Reflect back the list for confirmation.

## Output

```json
{
  "quarterlyPriorities": [
    "Ship platform migration by end of Q2",
    "Reduce operational toil by 30%"
  ]
}
```

## Rules

- Priorities inform strategic-ness scoring in TASK_SCORING.
- Do not invent priorities — only capture what {{userName}} states.
