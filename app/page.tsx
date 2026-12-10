import { connection } from "next/server";
import { StopList } from "@/components/StopList";
import { getStops } from "./actions";

export default async function StopsPage() {
  // The data file changes at runtime, so render on every request, never at build time.
  await connection();
  const stops = await getStops();

  return (
    <>
      <h1>Line stops</h1>
      <StopList stops={stops} />
    </>
  );
}
