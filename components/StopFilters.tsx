import Link from "next/link";
import { CAUSES, LINES } from "@/lib/domain/constants";
import type { FilterParams } from "@/lib/domain/filters";

// Plain GET form: filters end up in the URL (?line=2&cause=...&from=...&to=...), so a filtered
// view survives a reload and can be shared. No client-side JavaScript needed.
export function StopFilters({ params }: { params: FilterParams }) {
  return (
    <form method="get" className="filters">
      <label className="field">
        <span>Line</span>
        <select name="line" defaultValue={params.line ?? ""}>
          <option value="">All lines</option>
          {LINES.map((line) => (
            <option key={line} value={line}>
              Line {line}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Cause</span>
        <select name="cause" defaultValue={params.cause ?? ""}>
          <option value="">All causes</option>
          {CAUSES.map((cause) => (
            <option key={cause} value={cause}>
              {cause}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>From</span>
        <input type="date" name="from" defaultValue={params.from ?? ""} />
      </label>
      <label className="field">
        <span>To</span>
        <input type="date" name="to" defaultValue={params.to ?? ""} />
      </label>
      <button type="submit">Apply</button>
      <Link href="/">Clear</Link>
    </form>
  );
}
