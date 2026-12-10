export const LINES = [1, 2, 3] as const;
export type Line = (typeof LINES)[number];

// Stored as these exact strings; the order is also the tie-break order in the summary.
export const CAUSES = [
  "Mechanical failure",
  "Material shortage",
  "Changeover",
  "Quality issue",
  "Planned maintenance",
  "Other",
] as const;
export type Cause = (typeof CAUSES)[number];

export const COMMENT_MAX_LENGTH = 500;

// Allowed clock difference when checking "no future times".
export const FUTURE_TOLERANCE_MS = 60_000;
