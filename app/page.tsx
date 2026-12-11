import { StopFilters } from "@/components/StopFilters";
import { StopForm } from "@/components/StopForm";
import { StopList } from "@/components/StopList";
import type { FilterParams } from "@/lib/domain/filters";
import { getStops } from "./actions";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function StopsPage({ searchParams }: { searchParams: SearchParams }) {
  // Reading searchParams makes the page render on every request (data changes at runtime).
  const raw = await searchParams;
  const params: FilterParams = {
    line: firstValue(raw.line),
    cause: firstValue(raw.cause),
    from: firstValue(raw.from),
    to: firstValue(raw.to),
  };
  const { stops, filterErrors } = await getStops(params);

  return (
    <>
      <h1>Line stops</h1>

      <section>
        <h2>Log a stop</h2>
        <StopForm />
      </section>

      <section>
        <h2>Logged stops</h2>
        <StopFilters params={params} />
        {filterErrors.map((error) => (
          <p key={error} className="form-error">
            {error}
          </p>
        ))}
        <p className="muted">
          {stops.length} {stops.length === 1 ? "stop" : "stops"}
        </p>
        <StopList stops={stops} />
      </section>
    </>
  );
}

// ?line=1&line=2 gives an array; use the first value.
function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
