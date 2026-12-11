import { CAUSES, LINES, type Cause, type Line } from "./constants";
import type { Stop } from "./schemas";

// Half-open local-time range [start, end). null = open on that side (no limit).
export type DateRange = { start: Date | null; end: Date | null };

export type StopFilters = { line: Line | null; cause: Cause | null; range: DateRange };

// Raw URL values, as they come from the filter form (empty string = not set).
export type FilterParams = { line?: string; cause?: string; from?: string; to?: string };

// Newest first = latest start time first. Returns a new array.
export function sortNewestFirst(stops: Stop[]): Stop[] {
  return [...stops].sort(
    (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
  );
}

// Inclusive YYYY-MM-DD dates -> [from 00:00, day after `to` 00:00), in local time.
// An invalid date is reported and ignored; from after to is reported and the
// whole range is ignored. Reused by the summary.
export function parseDateRange(
  fromText = "",
  toText = "",
): { range: DateRange; errors: string[] } {
  const errors: string[] = [];
  const from = fromText ? parseLocalDate(fromText) : null;
  const to = toText ? parseLocalDate(toText) : null;
  if (fromText && !from) errors.push(`"From" is not a valid date: ${fromText}`);
  if (toText && !to) errors.push(`"To" is not a valid date: ${toText}`);

  if (from && to && from > to) {
    errors.push('"From" must not be after "To" — date filter ignored.');
    return { range: { start: null, end: null }, errors };
  }

  const end = to
    ? new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1)
    : null;
  return { range: { start: from, end }, errors };
}

export function parseFilters(params: FilterParams): {
  filters: StopFilters;
  errors: string[];
} {
  const { range, errors } = parseDateRange(params.from, params.to);
  let line: Line | null = null;
  if (params.line) {
    line = LINES.find((l) => String(l) === params.line) ?? null;
    if (line === null) errors.push(`Unknown line: ${params.line}`);
  }
  let cause: Cause | null = null;
  if (params.cause) {
    cause = CAUSES.find((c) => c === params.cause) ?? null;
    if (cause === null) errors.push(`Unknown cause: ${params.cause}`);
  }
  return { filters: { line, cause, range }, errors };
}

// A stop is shown if its interval [start, end ?? now) overlaps the range,
// so a stop crossing midnight appears on both days. Line and cause are exact matches.
export function filterStops(stops: Stop[], filters: StopFilters, now: Date): Stop[] {
  const rangeStart = filters.range.start?.getTime() ?? -Infinity;
  const rangeEnd = filters.range.end?.getTime() ?? Infinity;
  return stops.filter((stop) => {
    if (filters.line !== null && stop.line !== filters.line) return false;
    if (filters.cause !== null && stop.cause !== filters.cause) return false;
    const start = Date.parse(stop.startedAt);
    const end = stop.endedAt ? Date.parse(stop.endedAt) : now.getTime();
    return start < rangeEnd && rangeStart < end;
  });
}

// "2026-12-03" -> local midnight; null if the format is wrong or the day does not
// exist (new Date would turn 2026-02-30 into 2 March).
function parseLocalDate(text: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
