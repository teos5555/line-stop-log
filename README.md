# Line Stop Log

A small web app for a pump factory with three assembly lines. Operators log line stops as they happen (also while still ongoing) and close them later; the list can be filtered by line and date range. The summary shows downtime per line and per cause for a date range.

Built with Next.js 16 (App Router), React 19 and TypeScript. Data is stored in a local JSON file — no database, accounts or external services.

## Requirements

- **Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`** (developed on Node 24; see `.nvmrc`). Next.js 16 alone would run on Node 20.9, but Vitest 5 (the test runner) needs 22.12 or newer.
- npm (comes with Node).

## Run

```bash
npm install
npm run dev
```

Open http://localhost:3000. On the first page load the app copies the seed data (`data/stops.seed.json`, 30 stops from 30 Nov – 10 Dec 2026) to `data/stops.json`, which is where all changes are stored.

**Reset the data:** delete `data/stops.json`; it is recreated from the seed on the next page load.

## Tests and checks

```bash
npm test            # Vitest: validation, overlap, filters, summary, seed data
npx tsc --noEmit    # type check
npm run lint        # ESLint
```

The tests cover the logic most likely to break: overlap edge cases (back-to-back stops, ongoing stops), clipping of stops at the edges of a date range, the summary totals and sort order, and a check that every seed stop passes the app's own validation.

## Pages

- **`/` Stops** — "Log a stop" form, filters (line, cause, from, to), list newest first. Ongoing stops show an *Ongoing* badge and an inline form to close them.
- **`/summary` Summary** — date range (from, to); tables "Downtime per line" (all 3 lines, also when 0) and "Downtime per cause" (largest first), each with a total row.

## Validation rules

A stop is invalid if any of these fail. All rules are enforced on the server (Zod for the input shape, pure domain functions for rules that need the current time or the other stops). The browser only marks *Start* as required.

1. **Line** must be 1, 2 or 3.
2. **Cause** must be one of the six fixed causes.
3. **Start** is required and must be a valid date and time (non-existent dates like 30 February are rejected).
4. **End** is optional (empty = ongoing stop). If given, it must be **strictly after** start — a zero-length stop is meaningless.
5. **No future times:** start and end must not be later than now (1 minute tolerance for clock differences). It is a log, not a planner.
6. **No overlap on the same line:** a line cannot be stopped twice at the same time, and overlapping stops would double-count downtime. Intervals are half-open `[start, end)`; an ongoing stop extends to infinity. Consequences: at most one ongoing stop per line; a stop may start exactly when the previous one ended; different lines may overlap freely. The error message names the conflicting stop.
7. **Comment** is optional, trimmed, max 500 characters.
8. **Closing a stop:** the stop must exist and still be ongoing (re-closing would be editing, which is out of scope), and the end time must satisfy rules 4, 5 and 6.

Filter input (not a stop rule): `from` must not be after `to`; invalid filter values are shown as a message and ignored.

Deliberately **not** rules:
- No maximum duration — a line waiting for a spare part over a weekend is a real stop.
- No limit on how far back a start can be — copying in old paper sheets is legitimate.
- "Other" does not require a comment — forcing a comment tends to produce meaningless text.

## Ongoing stops in the summary

**Ongoing stops are excluded from the downtime totals.** The summary shows how many ongoing stops fall in the selected range ("N ongoing stops in this range are not included in downtime").

Why: the totals stay deterministic and auditable — the same range gives the same numbers no matter when you open the page. A stop that someone forgot to close cannot silently inflate the numbers; instead it stays visible in the list (badge) and in the summary note until it is closed.

## Date ranges

- Dates are **inclusive** and in **local time**: from `2026-12-03` to `2026-12-04` means `[3 Dec 00:00, 5 Dec 00:00)`.
- **List:** shows every stop whose time **overlaps** the range (an ongoing stop counts as running until now). A stop from 21:20 to 00:40 appears on both days.
- **Summary:** counts only the **part** of each closed stop that falls inside the range, so a stop crossing midnight or the edge of the range is split, never counted twice or in full in the wrong period.
- **Empty range = all time** (list and summary). The seed has fixed dates, so a "last 7 days" default would show an empty app later.
- Filters are kept in the URL (`/?line=2&cause=Changeover&from=2026-12-03&to=2026-12-04`), so a filtered view survives a reload and can be shared.

## Assumptions

- Single factory time zone; browser and server run on the same machine. `datetime-local` input is interpreted as server local time; times are stored as UTC ISO strings. The seed was written for Europe/Belgrade (CET).
- All reads and writes go through server actions in `app/actions.ts`; the pages (Server Components) call the read actions directly. I take this to satisfy "data is read and written through route handlers or server actions".
- "Newest first" = sorted by start time, descending.
- Durations are shown rounded to whole minutes, as `Xh Ym`.
- The summary is filtered by date range only (the brief does not ask for a line or cause filter there).
- The cause filter on the list is an extra, not required by the brief; line and cause filters are exact matches and combine with the date range.

## Known limitations

- **Writes are not atomic and not locked** (plain `fs.writeFile`). Two simultaneous writes could race, and a crash mid-write could corrupt `data/stops.json` (delete it to reset). Acceptable for a local single-user tool; SQLite would fix both. Temp-file + rename was considered but dropped because the rename can fail on Windows when the file is held open.
- **An ongoing stop blocks its line** (rule 6): no new stop can be logged on that line after its start until it is closed. The seed has two ongoing stops (Line 2 and Line 3), so to try the form on those lines, close them first — or use Line 1.
- If a stop is closed in another browser tab, the stale tab shows "This stop is already closed." but keeps the row as ongoing until the page is reloaded.
- The data file is local to the machine; no backups.

## Dependencies

Beyond the `create-next-app` scaffold (Next.js, React, TypeScript, ESLint):

- **`zod`** — one schema gives both the server-side validation of form input and the TypeScript type.
- **`vitest`** (dev) — runs TypeScript tests without Babel/Jest configuration.

Nothing else: no UI, date or chart libraries. IDs come from `crypto.randomUUID()`, dates from the native `Date` and `Intl` APIs, styling is plain CSS.

## Project structure

```
app/
  page.tsx              "/"  form + filters + list
  summary/page.tsx      "/summary"
  actions.ts            server actions: getStops, getSummary, createStop, closeStop
  layout.tsx, globals.css
components/             StopForm, CloseStopForm, StopFilters, StopList, SummaryTables
lib/domain/             pure logic, no I/O: constants, schemas (Zod), validation, filters, summary, format
lib/storage/            stopRepository.ts — the only code that touches the file system
data/                   stops.seed.json (committed), stops.json (runtime, gitignored)
tests/                  Vitest tests for the domain logic
docs/PLAN.md            the implementation plan written before coding
```

Domain code never reads the clock: the current time is passed in as `now`, which keeps it testable.

## Working with AI

- `CLAUDE.md` / `AGENTS.md` — instructions given to the coding agent.
- `docs/PLAN.md` — the plan and decisions agreed before coding (including the revision after the agent reviewed it).
- `PROMPTS.md` — tools, models and the prompt log.
- `NOTES.md` — time spent, what went wrong, what was changed by hand, what is unfinished.
