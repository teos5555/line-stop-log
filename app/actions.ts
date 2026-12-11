"use server";

import { revalidatePath } from "next/cache";
import {
  closeStopSchema,
  createStopSchema,
  toFieldErrors,
  type Stop,
} from "@/lib/domain/schemas";
import {
  filterStops,
  parseDateRange,
  parseFilters,
  sortNewestFirst,
  type FilterParams,
} from "@/lib/domain/filters";
import { summarize, type Summary } from "@/lib/domain/summary";
import { validateClose, validateNewStop } from "@/lib/domain/validation";
import { insert, readAll, update } from "@/lib/storage/stopRepository";

// Result of a form action, used with useActionState.
// `attempt` grows on every submit; the form uses it as its React key, so it remounts:
// with the submitted `values` after an error (React 19 resets the form after every
// action, even a failed one), or empty after success.
export type FormState =
  | { status: "idle"; attempt: number }
  | { status: "success"; attempt: number }
  | {
      status: "error";
      attempt: number;
      values: Record<string, string>;
      fieldErrors: Record<string, string>;
      formError?: string;
    };

// Invalid filter values are reported in `filterErrors` and ignored (not fatal).
export async function getStops(
  params: FilterParams,
): Promise<{ stops: Stop[]; filterErrors: string[] }> {
  const { filters, errors } = parseFilters(params);
  const stops = filterStops(await readAll(), filters, new Date());
  return { stops: sortNewestFirst(stops), filterErrors: errors };
}

// Downtime summary for an inclusive date range (empty = all time).
export async function getSummary(params: {
  from?: string;
  to?: string;
}): Promise<{ summary: Summary; allTime: boolean; rangeErrors: string[] }> {
  const { range, errors } = parseDateRange(params.from, params.to);
  const allTime = range.start === null && range.end === null;
  return { summary: summarize(await readAll(), range), allTime, rangeErrors: errors };
}

const CREATE_FIELDS = ["line", "cause", "startedAt", "endedAt", "comment"];

export async function createStop(
  prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const attempt = prevState.attempt + 1;
  const values = readFormValues(formData, CREATE_FIELDS);

  const parsed = createStopSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", attempt, values, fieldErrors: toFieldErrors(parsed.error) };
  }

  const result = validateNewStop(parsed.data, await readAll(), new Date());
  if (!result.ok) {
    const { fieldErrors, formError } = result;
    return { status: "error", attempt, values, fieldErrors, formError };
  }

  await insert({ id: crypto.randomUUID(), ...result.value });
  revalidateStopPages();
  return { status: "success", attempt };
}

export async function closeStop(
  prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const attempt = prevState.attempt + 1;
  const values = readFormValues(formData, ["id", "endedAt"]);

  const parsed = closeStopSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", attempt, values, fieldErrors: toFieldErrors(parsed.error) };
  }

  const { id, endedAt } = parsed.data;
  const result = validateClose(id, endedAt, await readAll(), new Date());
  if (!result.ok) {
    const { fieldErrors, formError } = result;
    return { status: "error", attempt, values, fieldErrors, formError };
  }

  await update(result.value);
  revalidateStopPages();
  return { status: "success", attempt };
}

function revalidateStopPages() {
  revalidatePath("/");
  revalidatePath("/summary");
}

// FormData -> plain strings ("" for a missing field), so they can be echoed back to the form.
function readFormValues(formData: FormData, fields: string[]): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of fields) {
    const value = formData.get(field);
    values[field] = typeof value === "string" ? value : "";
  }
  return values;
}
