# GitHub Issues

Phillip keeps specs and tickets in `phillip-hirsch/japan-trip-december-2026`. Use `gh issue` here. Without a Git remote, pass `--repo phillip-hirsch/japan-trip-december-2026`.

- Read the body, comments and labels together with `gh issue view <number> --json title,body,comments,labels,state`. Check what shipped before treating a ticket as current.
- Publish a spec with `gh issue create`. Link a ticket with `--parent <number>` and its dependencies with `--blocked-by <number>`. Create blockers first.
- **PRs as a request surface: no.** Only Phillip's issues enter triage.

## Wayfinder

Use one `wayfinder:map` issue with Notes, Decisions so far and Fog. Label child tickets `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling` or `wayfinder:task`. Create missing labels before use.

Claim the first open, unassigned child in map order whose blockers are closed. Assign it to yourself, post the answer, close it and link the decision from the map. If native relationships are unavailable, use a task list on the map and `Part of #…` and `Blocked by #…` in the ticket.
