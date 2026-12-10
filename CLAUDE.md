# CLAUDE.md — Line Stop Log

Small Next.js app for logging assembly-line stops (3 lines), listing/filtering them, closing ongoing ones and summarizing downtime. Take-home assignment with a 4-hour time box: **simple and complete beats clever**.

The full plan is in `docs/PLAN.md`. Implement only the step you are asked for. If something in the plan seems wrong, say so before deviating.

## Stack
- Next.js 16 (App Router), React 19, TypeScript (strict)
- Zod 4 for validation (use the v4 API, e.g. `z.flattenError(err)`, not the deprecated `err.flatten()`), Vitest 5 for tests
- Persistence: JSON file `data/stops.json` (auto-created from `data/stops.seed.json`), written with a plain `writeFile` (not atomic — accepted and documented)
- Plain CSS in `app/globals.css`, system font stack (no `next/font/google`: it needs network access at dev/build time)
- Node >= 22.12 (Vitest 5 requires it; Next 16 alone would allow 20.9)

## Commands
- `npm run dev` — run the app
- `npm test` — Vitest, run once
- `npx tsc --noEmit` — type check
- `npm run lint` — lint
Run test + type check + lint after every step and report the result.

## Rules
1. **No new dependencies.** `zod` and `vitest` are already installed and the `test` script exists — do not install anything. Ask first if you think something is needed.
2. **Do not commit.** I review and commit each step myself.
3. `lib/domain/*` is pure: no `fs`, no Next.js imports, and it never reads the current time (no `Date.now()`, no argument-less `new Date()`) — pass `now` as a parameter. Parsing a date string (`new Date(str)`) is fine.
4. `lib/` uses relative imports (so Vitest needs no alias config).
5. Only `lib/storage/stopRepository.ts` touches the file system.
6. All reads and writes go through server actions in `app/actions.ts`. A `"use server"` file exports only async functions.
7. Validation happens on the server (Zod for shape, domain functions for rules). Client-side checks are optional extras, never the only check.
8. Times are stored as UTC ISO strings; `datetime-local` input is parsed as local time.
9. In current Next.js, page `searchParams` is a Promise — await it.
9a. React 19 resets an uncontrolled `<form action={...}>` after every action, including failed ones. Server actions used with `useActionState` return the submitted values on failure, and the form uses them as `defaultValue`s so the user's input is not lost.
9b. Do not call `setState` inside `useEffect` (the installed `react-hooks/set-state-in-effect` lint rule rejects it). Inputs the user fills in (e.g. the end time when closing a stop) start empty.
10. Out of scope — do not build: login/roles, editing or deleting stops, deployment, mobile layout, real-time updates, charts, visual polish.
11. Keep components small and readable; I must be able to explain every line in an interview.
12. Tests: few and meaningful, on domain logic. No snapshot tests, no UI tests.
13. When done, list the files you changed and anything you were unsure about.
