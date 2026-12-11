import { describe, expect, it } from "vitest";
import type { DateRange } from "../lib/domain/filters";
import type { Stop } from "../lib/domain/schemas";
import { summarize } from "../lib/domain/summary";

const at = (iso: string) => new Date(iso);
const ALL_TIME: DateRange = { start: null, end: null };
// 10 Dec, 00:00 – 24:00 UTC
const DEC_10: DateRange = { start: at("2026-12-10T00:00:00Z"), end: at("2026-12-11T00:00:00Z") };

let nextId = 0;
function stop(line: Stop["line"], cause: Stop["cause"], startedAt: string, endedAt: string | null): Stop {
  return { id: `s${nextId++}`, line, cause, startedAt, endedAt, comment: null };
}

const minutesFor = (summary: ReturnType<typeof summarize>, line: number) =>
  summary.byLine.find((l) => l.line === line)?.minutes;

describe("summarize", () => {
  it("counts a stop fully inside the range in full, and lists all 3 lines", () => {
    const summary = summarize(
      [stop(1, "Changeover", "2026-12-10T08:00:00Z", "2026-12-10T08:45:00Z")],
      DEC_10,
    );
    expect(summary.byLine).toEqual([
      { line: 1, minutes: 45, stopCount: 1 },
      { line: 2, minutes: 0, stopCount: 0 },
      { line: 3, minutes: 0, stopCount: 0 },
    ]);
    expect(summary.totalMinutes).toBe(45);
  });

  it("counts only the part of a stop inside the range (clipping at both edges)", () => {
    const stops = [
      stop(2, "Mechanical failure", "2026-12-09T23:00:00Z", "2026-12-10T01:00:00Z"), // 60 min inside
      stop(2, "Mechanical failure", "2026-12-10T23:30:00Z", "2026-12-11T02:00:00Z"), // 30 min inside
      stop(2, "Mechanical failure", "2026-12-08T10:00:00Z", "2026-12-08T11:00:00Z"), // outside
    ];
    expect(minutesFor(summarize(stops, DEC_10), 2)).toBe(90);
    expect(summarize(stops, DEC_10).byLine[1].stopCount).toBe(2);
    expect(minutesFor(summarize(stops, ALL_TIME), 2)).toBe(120 + 150 + 60);
  });

  it("excludes ongoing stops from downtime but counts them in ongoingExcluded", () => {
    const stops = [
      stop(3, "Material shortage", "2026-12-10T09:00:00Z", null), // ongoing, in range
      stop(1, "Other", "2026-12-12T09:00:00Z", null), // ongoing, starts after the range
      stop(3, "Material shortage", "2026-12-10T07:00:00Z", "2026-12-10T07:20:00Z"),
    ];
    const summary = summarize(stops, DEC_10);
    expect(summary.totalMinutes).toBe(20);
    expect(summary.ongoingExcluded).toBe(1);
    expect(summarize(stops, ALL_TIME).ongoingExcluded).toBe(2);
  });

  it("sorts causes by downtime, largest first; ties keep the fixed cause order", () => {
    const stops = [
      stop(1, "Changeover", "2026-12-10T08:00:00Z", "2026-12-10T08:30:00Z"), // 30
      stop(2, "Mechanical failure", "2026-12-10T08:00:00Z", "2026-12-10T10:00:00Z"), // 120
      stop(3, "Quality issue", "2026-12-10T08:00:00Z", "2026-12-10T08:30:00Z"), // 30
    ];
    const causes = summarize(stops, DEC_10).byCause;
    expect(causes.map((c) => c.cause)).toEqual([
      "Mechanical failure",
      "Changeover",
      "Quality issue",
      "Material shortage",
      "Planned maintenance",
      "Other",
    ]);
    expect(causes[0]).toEqual({ cause: "Mechanical failure", minutes: 120, stopCount: 1 });
  });
});
