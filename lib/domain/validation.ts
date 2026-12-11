import { FUTURE_TOLERANCE_MS } from "./constants";
import type { Line } from "./constants";
import { formatDateTime } from "./format";
import type { CreateStopInput, Stop } from "./schemas";

export type FieldErrors = Record<string, string>;

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; fieldErrors: FieldErrors; formError?: string };

// Rules that need the current time or the existing stops (PLAN section 3,
// rules 4, 5, 6 and 8). Shape rules (1, 2, 3, 7) are handled by the Zod schemas.

export function validateNewStop(
  input: CreateStopInput,
  existingStops: Stop[],
  now: Date,
): ValidationResult<Omit<Stop, "id">> {
  const fieldErrors = checkTimes(input.startedAt, input.endedAt, now);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  const conflict = findOverlap(
    input.line,
    input.startedAt,
    input.endedAt,
    existingStops,
  );
  if (conflict) return { ok: false, fieldErrors: {}, formError: overlapMessage(conflict) };

  return {
    ok: true,
    value: {
      line: input.line,
      cause: input.cause,
      startedAt: input.startedAt.toISOString(),
      endedAt: input.endedAt?.toISOString() ?? null,
      comment: input.comment,
    },
  };
}

export function validateClose(
  id: string,
  endedAt: Date,
  existingStops: Stop[],
  now: Date,
): ValidationResult<Stop> {
  const stop = existingStops.find((s) => s.id === id);
  if (!stop) return { ok: false, fieldErrors: {}, formError: "This stop does not exist." };
  if (stop.endedAt !== null) {
    // Re-closing would be editing, which is out of scope.
    return { ok: false, fieldErrors: {}, formError: "This stop is already closed." };
  }

  const startedAt = new Date(stop.startedAt);
  const fieldErrors = checkTimes(startedAt, endedAt, now);
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  const conflict = findOverlap(stop.line, startedAt, endedAt, existingStops, stop.id);
  if (conflict) return { ok: false, fieldErrors: {}, formError: overlapMessage(conflict) };

  return { ok: true, value: { ...stop, endedAt: endedAt.toISOString() } };
}

// Half-open intervals [start, end); an ongoing stop (end = null) runs to infinity.
// So back-to-back stops (end == next start) do not overlap, and a line can have
// at most one ongoing stop. `ignoreId` excludes the stop being closed.
export function findOverlap(
  line: Line,
  start: Date,
  end: Date | null,
  stops: Stop[],
  ignoreId?: string,
): Stop | undefined {
  const startMs = start.getTime();
  const endMs = end ? end.getTime() : Infinity;
  return stops.find((other) => {
    if (other.line !== line || other.id === ignoreId) return false;
    const otherStart = Date.parse(other.startedAt);
    const otherEnd = other.endedAt ? Date.parse(other.endedAt) : Infinity;
    return startMs < otherEnd && otherStart < endMs;
  });
}

// Rule 4 (end strictly after start) and rule 5 (no future times).
function checkTimes(start: Date, end: Date | null, now: Date): FieldErrors {
  const errors: FieldErrors = {};
  const latestAllowed = now.getTime() + FUTURE_TOLERANCE_MS;
  if (start.getTime() > latestAllowed) errors.startedAt = "Start cannot be in the future";
  if (end) {
    if (end.getTime() <= start.getTime()) errors.endedAt = "End must be after start";
    else if (end.getTime() > latestAllowed) errors.endedAt = "End cannot be in the future";
  }
  return errors;
}

function overlapMessage(conflict: Stop): string {
  const when = conflict.endedAt
    ? `${formatDateTime(conflict.startedAt)} – ${formatDateTime(conflict.endedAt)}`
    : `${formatDateTime(conflict.startedAt)}, still ongoing`;
  return `Overlaps with an existing stop on Line ${conflict.line} (${when}). A line cannot be stopped twice at the same time.`;
}
