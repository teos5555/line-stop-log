"use client";

import { useActionState } from "react";
import { createStop, type FormState } from "@/app/actions";
import { CAUSES, LINES } from "@/lib/domain/constants";

const initialState: FormState = { status: "idle", attempt: 0 };

export function StopForm() {
  const [state, formAction, pending] = useActionState(createStop, initialState);
  const values = state.status === "error" ? state.values : {};
  const errors = state.status === "error" ? state.fieldErrors : {};

  return (
    // New key on every result: remount with the submitted values (error) or empty (success).
    <form key={state.attempt} action={formAction} className="stop-form">
      <Field label="Line" error={errors.line}>
        <select name="line" defaultValue={values.line ?? ""}>
          <option value="">Select line</option>
          {LINES.map((line) => (
            <option key={line} value={line}>
              Line {line}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Cause" error={errors.cause}>
        <select name="cause" defaultValue={values.cause ?? ""}>
          <option value="">Select cause</option>
          {CAUSES.map((cause) => (
            <option key={cause} value={cause}>
              {cause}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Start" error={errors.startedAt}>
        <input type="datetime-local" name="startedAt" required defaultValue={values.startedAt} />
      </Field>

      <Field label="End (empty = ongoing)" error={errors.endedAt}>
        <input type="datetime-local" name="endedAt" defaultValue={values.endedAt} />
      </Field>

      <Field label="Comment (optional)" error={errors.comment} wide>
        <textarea name="comment" rows={2} defaultValue={values.comment} />
      </Field>

      <div className="form-footer">
        {state.status === "error" && state.formError && (
          <p className="form-error">{state.formError}</p>
        )}
        {state.status === "success" && <p className="form-success">Stop logged.</p>}
        <button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Log stop"}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  error,
  wide = false,
  children,
}: {
  label: string;
  error?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={wide ? "field wide" : "field"}>
      <span>{label}</span>
      {children}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}
