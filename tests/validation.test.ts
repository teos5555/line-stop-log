import { describe, expect, it } from "vitest";
import type { CreateStopInput, Stop } from "../lib/domain/schemas";
import { findOverlap, validateClose, validateNewStop } from "../lib/domain/validation";

const NOW = new Date("2026-12-10T12:00:00Z");
const at = (iso: string) => new Date(iso);

function input(overrides: Partial<CreateStopInput> = {}): CreateStopInput {
  return {
    line: 1,
    cause: "Changeover",
    startedAt: at("2026-12-10T08:00:00Z"),
    endedAt: at("2026-12-10T08:30:00Z"),
    comment: null,
    ...overrides,
  };
}

function stop(overrides: Partial<Stop> = {}): Stop {
  return {
    id: "existing",
    line: 1,
    cause: "Mechanical failure",
    startedAt: "2026-12-10T09:00:00.000Z",
    endedAt: "2026-12-10T10:00:00.000Z",
    comment: null,
    ...overrides,
  };
}

describe("time rules", () => {
  it("rejects an end that is not after the start (equal or before)", () => {
    const equal = validateNewStop(input({ endedAt: at("2026-12-10T08:00:00Z") }), [], NOW);
    const before = validateNewStop(input({ endedAt: at("2026-12-10T07:00:00Z") }), [], NOW);
    expect(equal).toMatchObject({ ok: false, fieldErrors: { endedAt: "End must be after start" } });
    expect(before).toMatchObject({ ok: false, fieldErrors: { endedAt: "End must be after start" } });
  });

  it("rejects a start in the future, beyond the 1 minute tolerance", () => {
    const withinTolerance = validateNewStop(
      input({ startedAt: at("2026-12-10T12:00:30Z"), endedAt: null }), [], NOW);
    const future = validateNewStop(
      input({ startedAt: at("2026-12-10T12:05:00Z"), endedAt: null }), [], NOW);
    expect(withinTolerance.ok).toBe(true);
    expect(future).toMatchObject({ ok: false, fieldErrors: { startedAt: "Start cannot be in the future" } });
  });

  it("accepts an ongoing stop and returns it ready to store", () => {
    const result = validateNewStop(input({ endedAt: null }), [], NOW);
    expect(result).toEqual({
      ok: true,
      value: {
        line: 1,
        cause: "Changeover",
        startedAt: "2026-12-10T08:00:00.000Z",
        endedAt: null,
        comment: null,
      },
    });
  });
});

describe("overlap on the same line", () => {
  const existing = [stop()]; // Line 1, 09:00–10:00

  it("rejects an overlapping stop and names the conflicting one", () => {
    const result = validateNewStop(
      input({ startedAt: at("2026-12-10T09:30:00Z"), endedAt: at("2026-12-10T10:30:00Z") }),
      existing, NOW);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.formError).toContain("Line 1");
  });

  it("allows back-to-back stops (end == next start) on both sides", () => {
    const before = input({ startedAt: at("2026-12-10T08:00:00Z"), endedAt: at("2026-12-10T09:00:00Z") });
    const after = input({ startedAt: at("2026-12-10T10:00:00Z"), endedAt: at("2026-12-10T10:15:00Z") });
    expect(validateNewStop(before, existing, NOW).ok).toBe(true);
    expect(validateNewStop(after, existing, NOW).ok).toBe(true);
  });

  it("allows the same times on a different line", () => {
    const sameTimes = input({ line: 2, startedAt: at("2026-12-10T09:00:00Z"), endedAt: at("2026-12-10T10:00:00Z") });
    expect(validateNewStop(sameTimes, existing, NOW).ok).toBe(true);
  });

  it("treats an ongoing stop as running forever", () => {
    const ongoing = [stop({ endedAt: null })]; // Line 1, since 09:00
    const later = input({ startedAt: at("2026-12-10T11:00:00Z"), endedAt: at("2026-12-10T11:30:00Z") });
    const secondOngoing = input({ startedAt: at("2026-12-10T11:00:00Z"), endedAt: null });
    const earlier = input({ startedAt: at("2026-12-10T07:00:00Z"), endedAt: at("2026-12-10T08:00:00Z") });
    expect(validateNewStop(later, ongoing, NOW).ok).toBe(false);
    expect(validateNewStop(secondOngoing, ongoing, NOW).ok).toBe(false);
    expect(validateNewStop(earlier, ongoing, NOW).ok).toBe(true);
  });
});

describe("closing a stop", () => {
  it("closes an ongoing stop, ignoring the stop itself in the overlap check", () => {
    const ongoing = stop({ endedAt: null });
    expect(findOverlap(1, at("2026-12-10T09:00:00Z"), at("2026-12-10T11:00:00Z"), [ongoing])).toBe(ongoing);

    const result = validateClose(ongoing.id, at("2026-12-10T11:00:00Z"), [ongoing], NOW);
    expect(result).toEqual({ ok: true, value: { ...ongoing, endedAt: "2026-12-10T11:00:00.000Z" } });
  });

  it("rejects closing a stop that is already closed", () => {
    const result = validateClose("existing", at("2026-12-10T11:00:00Z"), [stop()], NOW);
    expect(result).toMatchObject({ ok: false, formError: "This stop is already closed." });
  });

  it("rejects a close time before the stop started", () => {
    const result = validateClose("existing", at("2026-12-10T08:00:00Z"), [stop({ endedAt: null })], NOW);
    expect(result).toMatchObject({ ok: false, fieldErrors: { endedAt: "End must be after start" } });
  });
});
