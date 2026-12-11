import { describe, expect, it } from "vitest";
import { filterStops, parseDateRange, parseFilters } from "../lib/domain/filters";
import type { Stop } from "../lib/domain/schemas";

// Built from local times, so the test works in any time zone.
const local = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).toISOString();

const NOW = new Date(2026, 11, 10, 12, 0);

// Line 2, 3 Dec 21:20 -> 4 Dec 00:40 (crosses midnight)
const nightStop: Stop = {
  id: "night",
  line: 2,
  cause: "Mechanical failure",
  startedAt: local(3, 21, 20),
  endedAt: local(4, 0, 40),
  comment: null,
};

function shownOn(from: string, to: string, stops: Stop[]) {
  return filterStops(stops, { line: null, cause: null, range: parseDateRange(from, to).range }, NOW);
}

describe("date range filter", () => {
  it("shows a stop crossing midnight on both days, but not the day after", () => {
    expect(shownOn("2026-12-03", "2026-12-03", [nightStop])).toHaveLength(1);
    expect(shownOn("2026-12-04", "2026-12-04", [nightStop])).toHaveLength(1);
    expect(shownOn("2026-12-05", "2026-12-05", [nightStop])).toHaveLength(0);
  });

  it("shows an ongoing stop in every range after its start (it runs until now)", () => {
    const ongoing: Stop = { ...nightStop, id: "ongoing", startedAt: local(10, 7, 40), endedAt: null };
    expect(shownOn("2026-12-10", "2026-12-10", [ongoing])).toHaveLength(1);
    expect(shownOn("2026-12-09", "2026-12-09", [ongoing])).toHaveLength(0);
  });

  it("reports from after to, and invalid values, and ignores them", () => {
    const reversed = parseFilters({ from: "2026-12-05", to: "2026-12-01" });
    expect(reversed.errors).toHaveLength(1);
    expect(reversed.filters.range).toEqual({ start: null, end: null });

    const invalid = parseFilters({ line: "7", from: "2026-02-30" });
    expect(invalid.errors).toHaveLength(2);
    expect(invalid.filters).toEqual({ line: null, cause: null, range: { start: null, end: null } });
  });
});

describe("cause filter", () => {
  it("keeps only stops with that cause, combined with line and date range", () => {
    const changeover: Stop = { ...nightStop, id: "c", cause: "Changeover" };
    const otherLine: Stop = { ...changeover, id: "c3", line: 3 };
    const { filters, errors } = parseFilters({
      line: "2",
      cause: "Changeover",
      from: "2026-12-03",
      to: "2026-12-03",
    });
    expect(errors).toEqual([]);
    expect(filterStops([nightStop, changeover, otherLine], filters, NOW)).toEqual([changeover]);
    expect(parseFilters({ cause: "Coffee" }).errors).toEqual(["Unknown cause: Coffee"]);
  });
});
