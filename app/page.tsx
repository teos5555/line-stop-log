import { connection } from "next/server";
import { StopForm } from "@/components/StopForm";
import { StopList } from "@/components/StopList";
import { getStops } from "./actions";

export default async function StopsPage() {
  // The data file changes at runtime, so render on every request, never at build time.
  await connection();
  const stops = await getStops();

  return (
    <>
      <h1>Line stops</h1>

      <section>
        <h2>Log a stop</h2>
        <StopForm />
      </section>

      <section>
        <h2>Logged stops</h2>
        <StopList stops={stops} />
      </section>
    </>
  );
}
