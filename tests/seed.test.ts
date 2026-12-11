import { describe, expect, it } from "vitest";
import seedJson from "../data/stops.seed.json";
import { createStopSchema, type Stop } from "../lib/domain/schemas";
import { validateNewStop } from "../lib/domain/validation";

const seed = seedJson as Stop[];

// The seed's reference "now" = its latest timestamp, so the test does not depend on today's date.
const seedNow = new Date(
  Math.max(...seed.flatMap((s) => [s.startedAt, s.endedAt ?? s.startedAt]).map(Date.parse)),
);

// What the browser would send from <input type="datetime-local"> (local time).
function toFormValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

describe("seed data", () => {
  it("has about 30 stops with unique ids", () => {
    expect(seed.length).toBeGreaterThanOrEqual(25);
    expect(new Set(seed.map((s) => s.id)).size).toBe(seed.length);
  });

  // Each seed stop goes through the same pipeline as a form submission
  // (Zod shape rules, then domain rules against all the other seed stops).
  it.each(seed.map((s) => [s.id, s] as const))("%s passes all validation rules", (_id, s) => {
    const parsed = createStopSchema.safeParse({
      line: String(s.line),
      cause: s.cause,
      startedAt: toFormValue(s.startedAt),
      endedAt: toFormValue(s.endedAt),
      comment: s.comment ?? "",
    });
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
    if (!parsed.success) return;

    const others = seed.filter((o) => o.id !== s.id);
    const result = validateNewStop(parsed.data, others, seedNow);
    expect(result, JSON.stringify(result)).toMatchObject({ ok: true });
  });
});
