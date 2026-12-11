"use client";

import { useActionState } from "react";
import { closeStop, type FormState } from "@/app/actions";

const initialState: FormState = { status: "idle", attempt: 0 };

// Shown in the End cell of an ongoing stop. The user types the end time (no prefill).
// After success the page re-renders and the row no longer shows this form.
export function CloseStopForm({ stopId }: { stopId: string }) {
  const [state, formAction, pending] = useActionState(closeStop, initialState);
  const endedAt = state.status === "error" ? state.values.endedAt : "";
  const error =
    state.status === "error"
      ? (state.formError ?? state.fieldErrors.endedAt ?? state.fieldErrors.id)
      : undefined;

  return (
    <form key={state.attempt} action={formAction} className="close-form">
      <span className="badge">Ongoing</span>
      <input type="hidden" name="id" value={stopId} />
      <input
        type="datetime-local"
        name="endedAt"
        required
        defaultValue={endedAt}
        aria-label="End time"
      />
      <button type="submit" disabled={pending}>
        {pending ? "Closing…" : "Close"}
      </button>
      {error && <span className="field-error">{error}</span>}
    </form>
  );
}
