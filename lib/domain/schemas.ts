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
