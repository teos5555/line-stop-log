import type { Stop } from "./schemas";

// Newest first = latest start time first. Returns a new array.
export function sortNewestFirst(stops: Stop[]): Stop[] {
  return [...stops].sort(
    (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
  );
}
