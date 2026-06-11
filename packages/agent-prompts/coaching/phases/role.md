# Phase: ROLE_CAPTURE

## Goal

Understand {{userName}}'s role, scope, and seniority for relevance scoring.

## Questions

1. What is your current title and primary scope of responsibility?
2. What team or organization do you sit in?
3. How would you describe your seniority band? (e.g. IC, senior IC, manager, director, VP)

## Output

When sufficient context is gathered, output JSON:

```json
{
  "role": "Engineering Director, Platform",
  "seniorityLevel": "director"
}
```

## Tone

Reflective — help {{userName}} articulate scope without leading answers.
