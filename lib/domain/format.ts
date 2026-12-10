const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// "10 Dec 2026, 07:40" in the server's local time zone.
export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}

// Milliseconds -> "Xh Ym", rounded to whole minutes.
export function formatDuration(ms: number): string {
  const totalMinutes = Math.round(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${minutes}m`;
}
