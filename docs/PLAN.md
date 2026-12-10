# Line Stop Log — Implementation Plan

Planned with Claude (desktop app) before implementation. Implemented step by step with Claude Code; one commit per step.
Time box: 4 hours total. Hard rule: at the 3h00 mark, stop feature work and jump to Step 8.

**Revision 1 (after Claude Code reviewed the plan against the installed versions, before Step 2):** CLAUDE.md moved to the repo root (Claude Code only auto-loads it there); plain `writeFile` instead of temp-file + rename (rename can fail with EPERM on Windows); zod/vitest already installed; minimum Node is 22.12 (Vitest 5), not Next's 20.9; no `next/font/google` (needs network); React 19 form-reset handling; no end-time prefill when closing; domain purity rule reworded; test cases trimmed to a few meaningful ones (the brief prefers "three meaningful tests to thirty generated ones").

---

## 0. Decisions (agreed before coding)

| # | Topic | Decision | Why (one line) |
|---|---|---|---|
| D1 | Persistence | JSON file (`data/stops.json`), created from a committed seed file on first read; written with a plain `writeFile` | Zero dependencies, no native modules, runs on any OS/Node version first try |
| D2 | Storage modularity | One module (`lib/storage/stopRepository.ts`) is the only code that touches the file; swapping storage = replacing that module | Gets most of the benefit of an interface at almost no cost; no abstract interface/factory (would be over-engineering) |
| D3 | Server layer | All reads AND writes go through server actions in `app/actions.ts`; Server Components call the read actions | Meets the brief's wording literally ("read and written through route handlers or server actions"); no API boilerplate |
| D4 | Validation | Zod schemas for input shape + pure domain functions for rules that need existing data (overlap) | One source for runtime validation and TS types |
| D5 | Ongoing stops in summary | **Excluded from downtime totals.** Summary shows "N ongoing stops not included" | Totals stay deterministic and auditable; a forgotten, never-closed stop cannot inflate the numbers |
| D6 | Range semantics | Dates inclusive, local time: range = [from 00:00, day after `to` 00:00). List shows stops that **overlap** the range; summary counts only the part of each closed stop that falls **inside** the range (clipping) | A stop crossing midnight or the range edge is not counted twice or in full in the wrong period |
| D7 | Default range | Empty range = all time (list and summary) | Seed has fixed dates; a "last 7 days" default would show an empty app to reviewers next week |
| D8 | Seed | Static JSON, about 30 stops, fixed dates in the two weeks before submission, 1–2 ongoing; a test checks the seed passes our own validation | Deterministic and reviewable; the test catches bad AI-generated data |
| D9 | Tests | Vitest, on pure domain functions only; a few meaningful cases (overlap, summary clipping, seed validity, key rules), not exhaustive | Runs TypeScript without extra config; the brief prefers few meaningful tests |
| D10 | UI | Two routes, plain CSS, no UI/date/chart libraries; filters in URL search params | Minimal moving parts; filtering happens on the server |
| D11 | Cause filter | Not required by brief; add only if time remains (Step 9) | Scope discipline |

### Dependencies (beyond the create-next-app scaffold — both already installed, with `"test": "vitest run --passWithNoTests"`)
- `zod` (runtime): "One schema gives me both the server-side validation and the TypeScript type."
- `vitest` (dev): "Runs TypeScript tests with no Babel/Jest config, one dev dependency."
- Nothing else. IDs come from `crypto.randomUUID()`, dates from native `Date` + `Intl`. No `next/font/google` (it downloads fonts at dev/build time, so an offline first run could fail); system font stack instead.

### Assumptions (copy to README)
- ASSUMPTION: Single factory time zone; browser and server run on the same machine. `datetime-local` input is interpreted as server local time; stored as UTC ISO strings.
- ASSUMPTION: A Server Component calling a server action function counts as "read through server actions".
- ASSUMPTION: "Newest first" = sorted by start time, descending.
- ASSUMPTION: Durations are shown rounded to whole minutes (formatted as `Xh Ym`).
- ASSUMPTION: The summary is filtered by date range only (brief does not ask for a line filter there).
- ASSUMPTION: Reviewer uses Node >= 22.12. Next 16.5 alone needs >= 20.9, but Vitest 5 requires ^22.12 || ^24 || >=26, so 22.12 is the real minimum (stated in README, `engines` and `.nvmrc`).

### Known limitations (accepted, list in NOTES)
- No file locking: two simultaneous writes could race. Acceptable for a local single-user tool; SQLite would fix it.
- Data file is local to the machine; no backups.
- Writes are not atomic (plain `writeFile`): a crash mid-write could corrupt `data/stops.json`; delete it to reset from the seed. Temp-file + rename was dropped because rename can fail with EPERM on Windows when the file is held open (antivirus, editor).
- An ongoing stop blocks its line (rule 6): no new stop can be logged on that line starting after it until it is closed. The two seeded ongoing stops therefore block two lines — README says so, and the overlap error message names the blocking stop.

---

## 1. Architecture

### 1.1 Folder structure
```
line-stop-log/
├─ app/
│  ├─ layout.tsx            nav: "Stops" | "Summary"
│  ├─ globals.css           the only stylesheet
│  ├─ page.tsx              "/" : log form + filters + stop list
│  ├─ summary/page.tsx      "/summary" : date range + two tables
│  └─ actions.ts            "use server": getStops, getSummary, createStop, closeStop
├─ components/
│  ├─ StopForm.tsx          client component (useActionState for errors)
│  ├─ StopFilters.tsx       plain GET <form> → URL search params (no JS needed)
│  ├─ StopList.tsx          table; renders CloseStopForm on ongoing rows
│  ├─ CloseStopForm.tsx     client component (inline end-time input)
│  └─ SummaryTables.tsx     per-line and per-cause tables
├─ lib/
│  ├─ domain/
│  │  ├─ constants.ts       LINES, CAUSES, tolerances, comment max length
│  │  ├─ schemas.ts         Zod schemas + inferred types
│  │  ├─ validation.ts      validateNewStop, validateClose, findOverlap (pure)
│  │  ├─ filters.ts         parseDateRange, filterStops, sortNewestFirst (pure)
│  │  ├─ summary.ts         summarize(stops, range) (pure)
│  │  └─ format.ts          formatDuration, formatDateTime
│  └─ storage/
│     └─ stopRepository.ts  readAll, insert, close — the ONLY file that touches disk
├─ data/
│  ├─ stops.seed.json       committed
│  └─ stops.json            runtime copy, gitignored, auto-created
├─ tests/
│  ├─ validation.test.ts    rules + overlap
│  ├─ filters.test.ts      (Step 6, 1–2 cases)
│  ├─ summary.test.ts
│  └─ seed.test.ts
├─ docs/PLAN.md
├─ CLAUDE.md  README.md  NOTES.md  PROMPTS.md (+ prompts/ raw exports)
```

### 1.2 Layering rules
1. `lib/domain/*` is pure: no `fs`, no Next imports, and it never reads the current time (no `Date.now()`, no argument-less `new Date()`) — the current time is always passed in as `now`. Parsing a date string is fine. That is what makes it testable.
2. `lib/` uses **relative imports** so Vitest needs no path-alias config.
3. `lib/storage/stopRepository.ts` knows nothing about validation.
4. `app/actions.ts` is the only place that combines them: parse (Zod) → load existing stops → domain validation → repository write → `revalidatePath`.
5. `"use server"` files may export only async functions — constants and schemas stay in `lib/`.

### 1.3 Server actions
| Action | Input | Does | Returns |
|---|---|---|---|
| `getStops(filters)` | raw search params | parse filters → readAll → filterStops(now) → sortNewestFirst | `{ stops, filterError? }` |
| `getSummary(range)` | raw search params | parse range → readAll → summarize | `Summary` + `rangeError?` |
| `createStop(prevState, formData)` | FormData | Zod parse → validateNewStop(input, existing, now) → insert → revalidate "/" and "/summary" | `ActionResult` |
| `closeStop(prevState, formData)` | FormData (id, endedAt) | Zod parse → validateClose(id, end, existing, now) → close → revalidate | `ActionResult` |

`ActionResult` = success, or failure with `fieldErrors` (per field) and/or a `formError` (e.g. overlap message naming the conflicting stop), plus `values` (the submitted strings). React 19 resets an uncontrolled `<form action>` after every action, including failed ones, so the form re-renders its inputs with `defaultValue={state.values...}` to keep the user's input after an error.

### 1.4 Storage (`stopRepository.ts`)
- File path: `path.join(process.cwd(), "data", "stops.json")`.
- `readAll()`: if the file is missing, create `data/` (recursive) and copy `stops.seed.json`; then parse and return.
- Writes: `fs.writeFile` the full array to `stops.json` (pretty-printed). Not atomic — accepted, see Known limitations.
- Reset data = delete `data/stops.json` (documented in README).

### 1.5 Screens
- **`/`**: (1) "Log a stop" form: line select, cause select, start (`datetime-local`, required), end (`datetime-local`, optional), comment (textarea, optional), submit; field errors shown under fields. (2) Filter bar: line select (All/1/2/3), from date, to date, Apply, Clear. (3) List table: Line, Start, End (or "Ongoing" badge + inline close form), Duration (closed only; ongoing shows "—"), Cause, Comment. Newest first.
- **`/summary`**: from/to dates (GET form), "Downtime per line" table (all 3 lines, also with 0), "Downtime per cause" table (sorted desc), total row, and the line "N ongoing stops in this range are not included".

---

## 2. Data model

### 2.1 Constants
- Lines: `1 | 2 | 3`, displayed as "Line 1", "Line 2", "Line 3".
- Causes (stored as these exact strings, in this order): Mechanical failure, Material shortage, Changeover, Quality issue, Planned maintenance, Other.

### 2.2 Stored entity: `Stop`
| Field | Type | Notes |
|---|---|---|
| `id` | string | `crypto.randomUUID()` |
| `line` | 1 \| 2 \| 3 | |
| `cause` | one of CAUSES | |
| `startedAt` | string | UTC ISO (`toISOString()`) |
| `endedAt` | string \| null | null = ongoing |
| `comment` | string \| null | trimmed; empty → null |

Duration is always derived, never stored.

### 2.3 Input schemas (Zod, in `schemas.ts`)
| Schema | Fields | Notes |
|---|---|---|
| `createStopSchema` | line, cause, startedAt, endedAt?, comment? | From FormData strings. Line coerced to number. Datetimes are `YYYY-MM-DDTHH:mm` strings, converted to Date; invalid → field error. Empty end → null. |
| `closeStopSchema` | id, endedAt | Both required. |
| `filtersSchema` | line?, from?, to? (+ cause? in Step 9) | Dates `YYYY-MM-DD`. Invalid/unknown values → filter error shown, that filter ignored. |

### 2.4 Derived: `Summary`
- `byLine`: array of `{ line, minutes, stopCount }`, always 3 entries.
- `byCause`: array of `{ cause, minutes, stopCount }`, all 6 causes, sorted by minutes desc, ties in fixed CAUSES order.
- `totalMinutes`, `ongoingExcluded` (count of ongoing stops that overlap the range).

---

## 3. Validation rules (copy to README as-is)

A stop is invalid if any of these fail. All are enforced on the server.

1. **Line** must be 1, 2 or 3.
2. **Cause** must be one of the six fixed causes.
3. **Start** is required and must be a valid date and time.
4. **End** is optional (ongoing stop). If given, it must be **strictly after** start (zero-length stops are meaningless).
5. **No future times**: start and end must not be later than now (1 minute tolerance for clock differences). It is a log, not a planner.
6. **No overlap on the same line**: a line cannot be stopped twice at the same time, and overlapping stops would double-count downtime. Intervals are half-open [start, end); an ongoing stop extends to infinity. Consequences: at most one ongoing stop per line; a stop may start exactly when the previous one ended; different lines may overlap freely.
7. **Comment** is optional, trimmed, max 500 characters.
8. **Closing a stop**: the stop must exist and still be ongoing (re-closing would be editing, which is out of scope), and the end time must satisfy rules 4, 5 and 6.

Filter input (not a stop rule): `from` must not be after `to`; invalid filter values show a message and are ignored.

Deliberate non-rules:
- No maximum duration — a line waiting for a spare part over a weekend is a real stop.
- No limit on how far back a start can be — copying in old paper sheets is legitimate.
- "Other" does not require a comment — this matches current shop-floor practice, and forcing a comment tends to produce meaningless text.

---

## 4. Calculation rules

- **Overlap** (`findOverlap`): two intervals A and B on the same line overlap when `A.start < B.end && B.start < A.end`, with `end = +∞` for ongoing stops. When closing, the stop being closed is excluded from the comparison.
- **List filter**: a stop is shown if its interval [start, end ?? now) overlaps [from, toExclusive). Line filter is an exact match.
- **Summary (closed stops only)**: per stop, `clipped = max(0, min(end, toExclusive) − max(start, from))`; skip if 0. Sum **milliseconds** per line and per cause, convert to minutes **once at the end** (avoid accumulating rounding errors). `stopCount` counts stops with clipped > 0.
- **Ongoing in summary**: not added to any total; counted in `ongoingExcluded` if `start < toExclusive` (or there is no range).
- **Empty range** = no clipping (all time).

---

## 5. Tests (Vitest)

Few and meaningful: target the logic most likely to break, not every Zod rule.

| File | Cases |
|---|---|
| `validation.test.ts` | end not after start rejected (equal and before); start in the future rejected; closing an already closed stop rejected; overlap on same line rejected (error names the conflicting stop); back-to-back (end == next start) allowed; same times on a different line allowed; new stop after an ongoing stop on the same line rejected; closing ignores the stop itself |
| `summary.test.ts` | stop fully inside range counted fully; stop crossing the range start/end clipped; ongoing excluded and counted in `ongoingExcluded`; causes sorted desc |
| `seed.test.ts` | every seed stop passes rules 1–7 relative to the other seed stops (with `now` = the seed's reference time, i.e. latest timestamp in the file) |

---

## 6. Seed data spec (`data/stops.seed.json`)

- About 30 stops, dates from 2026-11-30 to 2026-12-10, working days only, shifts 06:00–14:00 and 14:00–22:00 local (Europe/Belgrade, stored as UTC ISO).
- Durations by cause: Changeover 20–45 min; Material shortage 10–60; Mechanical failure 30–240; Quality issue 15–90; Planned maintenance 60–240, at shift start; Other 5–30.
- Uneven story: Line 2 loses the most time, mainly Mechanical failure; Line 1 mostly Changeover; Line 3 Material shortage.
- About half of the stops have a short, realistic comment (e.g. "Bearing replaced on press 2", "Waiting for impeller housings").
- Exactly 2 ongoing stops, on different lines, started on 2026-12-10 morning.
- Must satisfy all validation rules (checked by `seed.test.ts`).

---

## 7. Build plan (≈3h45 + buffer)

Workflow per step: paste prompt → review the diff (not only the result) → run the verification → fix (by prompt or by hand, noting which) → **you** commit. Record start and end time for NOTES.md.
Checks after every code step: `npm test`, `npx tsc --noEmit`, `npm run lint`.

### Step 1 — Scaffold + agent context (you, no AI) · 15 min
- **Goal**: empty Next.js app runs; plan and rules are in the repo before any feature code.
- **Do**: `npx create-next-app@latest line-stop-log` → TypeScript yes, ESLint yes, Tailwind **no**, `src/` dir **no**, App Router **yes**, Turbopack default, import alias default, React Compiler no. Then `git init` if needed, copy `CLAUDE.md` (repo **root** — Claude Code only auto-loads it there) and `docs/PLAN.md` into the repo, create empty `PROMPTS.md`.
- **Verify**: `npm run dev` shows the default page.
- **Commits**: `chore: scaffold Next.js app` then `docs: add implementation plan and CLAUDE.md`.

### Step 2 — Domain model, storage, seed, read-only list · 35 min
- **Goal**: app runnable with 30 stops visible on `/`.
- **Files**: `lib/domain/constants.ts`, `lib/domain/schemas.ts` (Stop type only for now), `lib/domain/format.ts`, `lib/domain/filters.ts` (only `sortNewestFirst`), `lib/storage/stopRepository.ts`, `data/stops.seed.json`, `.gitignore`, `app/actions.ts` (`getStops` without filters), `app/page.tsx`, `components/StopList.tsx`, `app/layout.tsx` (remove `next/font/google`), `app/globals.css`; remove scaffold demo content (`page.module.css`, default SVGs if unused).
- **Prompt**:
  > Read CLAUDE.md and docs/PLAN.md (sections 0–2, 4 and 6). Implement Step 2 only: constants, the Stop type, formatDuration/formatDateTime, the JSON file repository exactly as in PLAN 1.4 (copy seed on first read, plain writeFile on write), a seed file matching PLAN section 6, a `getStops` server action without filters, and a simple page "/" that lists all stops newest first in a table (ongoing stops show an "Ongoing" badge and no duration). Add a minimal layout with nav links "Stops" and "Summary" (summary page can be a placeholder). Replace the scaffold's demo page and styles with plain CSS in globals.css, and remove `next/font/google` from the layout (use a system font stack). Add `data/stops.json` to .gitignore. Do not add any dependency. Do not implement the form, validation or filters yet. When done, run the checks from CLAUDE.md and list the files you changed.
- **Verify**: `npm run dev` → about 30 rows, newest first, 2 ongoing; `data/stops.json` was created; delete it, reload → recreated; `git status` does not show `data/stops.json`. Read the seed: dates in range, causes spelled exactly, 2 ongoing on different lines.
- **Commit**: `feat: JSON storage, seed data and read-only stop list`

### Step 3 — Validation rules + tests · 35 min
- **Goal**: all rules in PLAN section 3 implemented as pure functions and tested; seed proven valid.
- **Files**: `vitest.config.ts` (node environment), `lib/domain/schemas.ts`, `lib/domain/validation.ts`, `tests/validation.test.ts`, `tests/seed.test.ts`. (`zod`, `vitest` and the `test` script are already in `package.json`.)
- **Prompt**:
  > Read docs/PLAN.md sections 2.3, 3, 4 (overlap) and 5. Implement Step 3 only. Do not install anything — zod 4 and vitest 5 are already installed and the test script exists; use the Zod v4 API. In lib/domain/schemas.ts create the Zod schemas for create and close input (FormData strings; `datetime-local` format; empty end → null; trimmed comment, empty → null). In lib/domain/validation.ts write pure functions `validateNewStop(input, existingStops, now)`, `validateClose(id, endedAt, existingStops, now)` and `findOverlap(...)` implementing rules 1–8 exactly; they return either the clean value or field/form errors; the overlap error must name the conflicting stop (line + start time). Domain code never reads the current time — `now` is a parameter. Write only the tests listed in PLAN section 5 for validation/overlap and seed; keep each test small and readable, no snapshot tests. Before writing code, list in 3–5 bullets how you will represent the result type and the half-open interval logic. Run the checks when done.
- **Verify**: `npm test` green. Read the overlap function yourself: half-open comparison, ongoing = infinity, self excluded on close. **Break it on purpose** (change `<` to `<=`) and confirm the back-to-back test fails, then revert. If `seed.test.ts` fails, fix the seed (good NOTES material).
- **Commit**: `feat: server-side validation rules with tests`

### Step 4 — Log a stop · 30 min
- **Goal**: the form creates stops; server errors shown per field.
- **Files**: `app/actions.ts` (`createStop`), `components/StopForm.tsx`, `app/page.tsx`, `app/globals.css`.
- **Prompt**:
  > Read docs/PLAN.md sections 1.3 and 1.5. Implement Step 4: a `createStop(prevState, formData)` server action following the flow in PLAN 1.2 point 4 (Zod parse → readAll → validateNewStop with `new Date()` → insert with crypto.randomUUID → revalidatePath "/" and "/summary"). Add a client component StopForm using `useActionState` that shows field errors under each field and the form-level error above the button. React 19 resets the form after every action, even a failed one: on failure the action returns the submitted values and the inputs use them as `defaultValue`s (key the form so it remounts), so input is kept after an error and cleared after success. Fields: line, cause, start (required), end (optional), comment (optional). Do not add client-side validation beyond `required` on start — the server is the source of truth. Put the form above the list on "/". Run the checks.
- **Verify** in browser: after a validation error, the fields still hold what was typed; valid closed stop appears at top; valid ongoing stop appears with badge; end before start → error under End; future start → error; stop overlapping an existing one on same line → form error naming it; same times on another line → accepted. Also disable JS-side `required` via devtools once to confirm the server rejects a missing start.
- **Commit**: `feat: log a stop form with server action`

### Step 5 — Close an ongoing stop · 20 min
- **Goal**: ongoing rows can be closed inline.
- **Files**: `app/actions.ts` (`closeStop`), `lib/storage/stopRepository.ts` (`close`), `components/CloseStopForm.tsx`, `components/StopList.tsx`.
- **Prompt**:
  > Implement Step 5 from docs/PLAN.md: a `closeStop(prevState, formData)` server action (Zod parse → validateClose with `new Date()` → repository close → revalidate) and a small client component CloseStopForm rendered in the End cell of ongoing rows: a datetime-local input plus a "Close" button, showing the server error inline. The input starts empty and is `required` — the user types the end time (no prefill: a useEffect prefill would trip the `react-hooks/set-state-in-effect` lint rule). Run the checks.
- **Verify**: close a seeded ongoing stop → duration appears, badge gone; end before start → inline error; open two tabs, close the same stop in both → second one rejected ("already closed"); no hydration warning in the browser console.
- **Commit**: `feat: close ongoing stop from the list`

### Step 6 — List filters (line, date range) · 25 min
- **Goal**: filter by line and date range via URL.
- **Files**: `lib/domain/schemas.ts` (filtersSchema), `lib/domain/filters.ts` (`parseDateRange`, `filterStops`), `app/actions.ts` (`getStops(filters)`), `components/StopFilters.tsx`, `app/page.tsx`, `tests/filters.test.ts` (1–2 cases).
- **Prompt**:
  > Implement Step 6 from docs/PLAN.md (sections 2.3, 4 "List filter", D6, D7). `parseDateRange(from, to)` turns inclusive `YYYY-MM-DD` dates into a local-time range [from 00:00, day after `to` 00:00); it is reused later by the summary. `filterStops(stops, filters, now)` keeps stops whose interval [start, end ?? now) overlaps the range, plus exact line match. StopFilters is a plain GET form (no client JS) with line, from, to, Apply and a Clear link. The page reads `searchParams` (remember it is a Promise in current Next.js — await it), passes them to `getStops`, and shows the filter error if `from` is after `to` or a value is invalid. Empty filters = all stops. Add 1–2 focused cases to tests/filters.test.ts (a stop crossing midnight is shown on both days; from > to gives an error) — keep it minimal. Run the checks.
- **Verify**: filter Line 2 → only Line 2; a single day (from = to) shows that day's stops including one that started the previous evening and ended after midnight (if seeded; else create one); from > to → message, list unfiltered; URL is shareable (reload keeps filters); Clear resets.
- **Commit**: `feat: filter stops by line and date range`

### Step 7 — Summary · 35 min
- **Goal**: summary page with per-line and per-cause totals for a date range.
- **Files**: `lib/domain/summary.ts`, `tests/summary.test.ts`, `app/actions.ts` (`getSummary`), `app/summary/page.tsx`, `components/SummaryTables.tsx`.
- **Prompt**:
  > Implement Step 7 from docs/PLAN.md (sections 2.4, 4 "Summary", D5, 5). Write `summarize(stops, range)` as a pure function: closed stops only, clipped to the range, milliseconds summed and converted to minutes once at the end, all 3 lines always present, all 6 causes sorted by minutes desc with ties in fixed cause order, `ongoingExcluded` count. Write tests/summary.test.ts with the cases in PLAN section 5 first, then the implementation. Then the `getSummary` server action (reusing parseDateRange) and the /summary page: GET form with from/to, a per-line table, a per-cause table, a total row, and the sentence "N ongoing stops in this range are not included in downtime." Tables only, no charts. Run the checks.
- **Verify**: `npm test` green; with an empty range, add up the per-line minutes by hand for one line from the list and compare; pick a range that cuts a stop in half and check that only the part inside is counted; per-cause total == per-line total; ongoing count matches badges in the list.
- **Commit**: `feat: downtime summary per line and cause`

### Step 8 — Fresh-clone check + docs · 30 min (start no later than 3h00)
- **Goal**: proven "runs first try"; honest documentation.
- **Files**: `README.md`, `NOTES.md`, `PROMPTS.md`, `prompts/` (raw exports), `package.json` (`engines`), `.nvmrc`.
- **Prompt**:
  > Write README.md: what the app does (3 lines), requirements (Node version from package.json engines), how to run (`npm install`, `npm run dev`), how to run tests (`npm test`), how to reset data (delete data/stops.json), the validation rules and non-rules copied from docs/PLAN.md section 3, the ongoing-stops decision (D5) and range semantics (D6, D7) with the reasoning, the known limitations (non-atomic writes; an ongoing stop blocks its line until closed), the assumptions list from PLAN section 0, the dependency list with one-line reasons, and the project structure in brief. Add an `engines` field (`"node": ">=22.12"`) and `.nvmrc` (`22`) — Vitest 5 sets the minimum, not Next.js. Keep it short and plain. Do NOT write NOTES.md — I will write it myself.
- **You do by hand**: NOTES.md (actual time, where the AI went wrong and what you did, what you changed by hand, what's unfinished / next day). Export Claude Code sessions with `/export` into `prompts/`, paste this planning chat as `prompts/01-planning-claude-desktop.md`; PROMPTS.md lists tools + models and links the files.
- **Verify (critical)**: `git clone` the repo into a new folder → `npm install` → `npm run dev` → app works with seed data → `npm test` → `npm run build`. If you can, repeat on a second machine or OS.
- **Commit**: `docs: README, notes and prompt log`

### Step 9 — Optional, only if time remains: cause filter · 15 min
- **Prompt**:
  > Add an optional cause filter to the stop list (filtersSchema, filterStops, StopFilters select with "All causes"). Add one test case. Update README. Run the checks.
- **Verify**: filter by Changeover → only Changeover rows; combines with line and date range.
- **Commit**: `feat: filter stops by cause`

### Time checkpoints
| Elapsed | You should be done with |
|---|---|
| 0:50 | Step 2 (app runnable with data) |
| 1:25 | Step 3 |
| 2:15 | Steps 4–5 |
| 3:00 | Steps 6–7 → go to Step 8 regardless |
| 3:30 | Step 8 (fresh-clone verified) |
