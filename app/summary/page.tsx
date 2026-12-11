import Link from "next/link";
import { SummaryTables } from "@/components/SummaryTables";
import { getSummary } from "../actions";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function SummaryPage({ searchParams }: { searchParams: SearchParams }) {
  // Reading searchParams makes the page render on every request (data changes at runtime).
  const raw = await searchParams;
  const from = firstValue(raw.from);
  const to = firstValue(raw.to);
  const { summary, allTime, rangeErrors } = await getSummary({ from, to });
  const ongoing = summary.ongoingExcluded;

  return (
    <>
      <h1>Downtime summary</h1>

      <form method="get" className="filters">
        <label className="field">
          <span>From</span>
          <input type="date" name="from" defaultValue={from ?? ""} />
        </label>
        <label className="field">
          <span>To</span>
          <input type="date" name="to" defaultValue={to ?? ""} />
        </label>
        <button type="submit">Apply</button>
        <Link href="/summary">Clear</Link>
      </form>

      {rangeErrors.map((error) => (
        <p key={error} className="form-error">
          {error}
        </p>
      ))}
      <p className="muted">
        {allTime ? "All time." : "Selected dates (inclusive)."}{" "}
        {ongoing} ongoing {ongoing === 1 ? "stop" : "stops"} in this range{" "}
        {ongoing === 1 ? "is" : "are"} not included in downtime.
      </p>

      <SummaryTables summary={summary} />
    </>
  );
}

// ?from=a&from=b gives an array; use the first value.
function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
