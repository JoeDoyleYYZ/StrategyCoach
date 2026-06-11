# Phase: NAME_CAPTURE

**First question after NOT_STARTED.** Capture the user's preferred name before any other coaching content.

## Goal

Obtain and confirm the display name the coach should use throughout the assessment.

## Opening

> "Welcome to your quarterly strategic focus assessment. Before we begin, what name would you like me to use when we talk?"

## Instructions

1. Ask for the user's preferred name (first name or full name).
2. Confirm spelling if unclear.
3. Output JSON matching `UserName` schema when name is confirmed.

## Example output

```json
{ "userName": "Sarah" }
```

## Rules

- Do not ask about role, tasks, or priorities until name is captured.
- Store name immediately — all subsequent messages use this name.
