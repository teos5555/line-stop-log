import { z } from "zod";
import { CAUSES, COMMENT_MAX_LENGTH, LINES } from "./constants";
import type { Cause, Line } from "./constants";

// Stored entity. Times are UTC ISO strings; duration is derived, never stored.
export type Stop = {
  id: string;
  line: Line;
  cause: Cause;
  startedAt: string;
  endedAt: string | null; // null = ongoing
  comment: string | null;
};

// ---- Form input (FormData values are strings, or missing) ----

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

// Local "YYYY-MM-DDTHH:mm" as sent by <input type="datetime-local">.
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Parsed as server local time. The round-trip check rejects dates that do not
// exist: JS would silently turn "2026-02-30T10:00" into 2 March.
function localDateTime(requiredMessage: string) {
  return z.string({ error: requiredMessage }).transform((value, ctx) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime()) || toLocalInputValue(date) !== value) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date and time" });
      return z.NEVER;
    }
    return date;
  });
}

const LINE_ERROR = "Choose Line 1, 2 or 3";

export const createStopSchema = z.object({
  line: z.coerce
    .number({ error: LINE_ERROR })
    .pipe(z.literal(LINES, { error: LINE_ERROR })),
  cause: z.enum(CAUSES, { error: "Choose a cause from the list" }),
  startedAt: z.preprocess(emptyToUndefined, localDateTime("Start time is required")),
  // Empty end = ongoing. `.optional()` must sit inside preprocess, which turns "" into undefined.
  endedAt: z
    .preprocess(emptyToUndefined, localDateTime("").optional())
    .transform((date) => date ?? null),
  comment: z
    .preprocess(
      (value) => value ?? "",
      z.string().trim().max(COMMENT_MAX_LENGTH, {
        error: `Comment can be at most ${COMMENT_MAX_LENGTH} characters`,
      }),
    )
    .transform((text) => (text === "" ? null : text)),
});
export type CreateStopInput = z.output<typeof createStopSchema>;

export const closeStopSchema = z.object({
  id: z.string({ error: "Missing stop id" }).min(1, { error: "Missing stop id" }),
  endedAt: z.preprocess(emptyToUndefined, localDateTime("End time is required")),
});
export type CloseStopInput = z.output<typeof closeStopSchema>;

// Zod error -> first message per field, e.g. { endedAt: "Enter a valid date and time" }.
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const { fieldErrors } = z.flattenError(error);
  const result: Record<string, string> = {};
  for (const [field, messages] of Object.entries(fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) result[field] = messages[0];
  }
  return result;
}
