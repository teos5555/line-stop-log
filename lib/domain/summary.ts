import { CAUSES, LINES, type Cause, type Line } from "./constants";
import type { DateRange } from "./filters";
import type { Stop } from "./schemas";

export type LineTotal = { line: Line; minutes: number; stopCount: number };
export type CauseTotal = { cause: Cause; minutes: number; stopCount: number };

export type Summary = {
  byLine: LineTotal[]; // always all 3 lines, in line order
  byCause: CauseTotal[]; // all 6 causes, largest downtime first
  totalMinutes: number;
  ongoingExcluded: number; // ongoing stops in the range, not counted in downtime
};

// Downtime per line and per cause for a date range.
// - Only closed stops count. Ongoing stops are excluded (their end is unknown) and
//   only counted in `ongoingExcluded`.
// - Each stop counts only the part that falls inside the range (clipping), so a stop
//   crossing midnight or a range edge is split correctly.
// - Milliseconds are summed and converted to minutes once at the end.
export function summarize(stops: Stop[], range: DateRange): Summary {
  const rangeStart = range.start?.getTime() ?? -Infinity;
  const rangeEnd = range.end?.getTime() ?? Infinity;

  // Running totals, one entry per line / cause, in the fixed order.
  const lines = LINES.map((line) => ({ line, ms: 0, stopCount: 0 }));
  const causes = CAUSES.map((cause) => ({ cause, ms: 0, stopCount: 0 }));
  let totalMs = 0;
  let ongoingExcluded = 0;

  for (const stop of stops) {
    const start = Date.parse(stop.startedAt);
    if (stop.endedAt === null) {
      // An ongoing stop runs until now, so it overlaps the range if it started before the range ends.
      if (start < rangeEnd) ongoingExcluded++;
      continue;
    }
    const end = Date.parse(stop.endedAt);
    const clippedMs = Math.min(end, rangeEnd) - Math.max(start, rangeStart);
    if (clippedMs <= 0) continue; // outside the range

    const lineTotal = lines[LINES.indexOf(stop.line)];
    const causeTotal = causes[CAUSES.indexOf(stop.cause)];
    lineTotal.ms += clippedMs;
    lineTotal.stopCount++;
    causeTotal.ms += clippedMs;
    causeTotal.stopCount++;
    totalMs += clippedMs;
  }

  const byLine = lines.map(({ line, ms, stopCount }) => ({
    line,
    minutes: toMinutes(ms),
    stopCount,
  }));
  // Array.sort is stable, so ties keep the fixed CAUSES order.
  const byCause = causes
    .map(({ cause, ms, stopCount }) => ({ cause, minutes: toMinutes(ms), stopCount }))
    .sort((a, b) => b.minutes - a.minutes);

  return { byLine, byCause, totalMinutes: toMinutes(totalMs), ongoingExcluded };
}

function toMinutes(ms: number): number {
  return Math.round(ms / 60_000);
}
