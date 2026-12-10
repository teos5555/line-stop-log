# CLAUDE.md — Line Stop Log

Small Next.js app for logging assembly-line stops (3 lines), listing/filtering them, closing ongoing ones and summarizing downtime. Take-home assignment with a 4-hour time box: **simple and complete beats clever**.

The full plan is in `docs/PLAN.md`. Implement only the step you are asked for. If something in the plan seems wrong, say so before deviating.

## Stack
- Next.js (App Router), React, TypeScript (strict)
- Zod for validation, Vitest for tests
- Persistence: JSON file `data/stops.json` (auto-created from `data/stops.seed.json`)
- Plain CSS in `app/globals.css`

## Commands
- `npm run dev` — run the app
- `npm test` — Vitest, run once
- `npx tsc --noEmit` — type check
- `npm run lint` — lint
Run test + type check + lint after every step and report the result.

## Rules
1. **No new dependencies** beyond `zod` and `vitest`. Ask first if you think one is needed.
2. **Do not commit.** I review and commit each step myself.
3. `lib/domain/*` is pure: no `fs`, no Next.js imports, no `new Date()` — pass `now` as a parameter.
4. `lib/` uses relative imports (so Vitest needs no alias config).
5. Only `lib/storage/stopRepository.ts` touches the file system.
6. All reads and writes go through server actions in `app/actions.ts`. A `"use server"` file exports only async functions.
7. Validation happens on the server (Zod for shape, domain functions for rules). Client-side checks are optional extras, never the only check.
8. Times are stored as UTC ISO strings; `datetime-local` input is parsed as local time.
9. In current Next.js, page `searchParams` is a Promise — await it.
10. Out of scope — do not build: login/roles, editing or deleting stops, deployment, mobile layout, real-time updates, charts, visual polish.
11. Keep components small and readable; I must be able to explain every line in an interview.
12. Tests: few and meaningful, on domain logic. No snapshot tests, no UI tests.
13. When done, list the files you changed and anything you were unsure about.
