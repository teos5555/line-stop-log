import type { Summary } from "@/lib/domain/summary";
import { formatDuration } from "@/lib/domain/format";

const formatMinutes = (minutes: number) => formatDuration(minutes * 60_000);

export function SummaryTables({ summary }: { summary: Summary }) {
  return (
    <div className="summary-tables">
      <section>
        <h2>Downtime per line</h2>
        <table>
          <thead>
            <tr>
              <th>Line</th>
              <th>Downtime</th>
              <th>Stops</th>
            </tr>
          </thead>
          <tbody>
            {summary.byLine.map((row) => (
              <tr key={row.line}>
                <td>Line {row.line}</td>
                <td>{formatMinutes(row.minutes)}</td>
                <td>{row.stopCount}</td>
              </tr>
            ))}
          </tbody>
          <TotalRow summary={summary} />
        </table>
      </section>

      <section>
        <h2>Downtime per cause</h2>
        <table>
          <thead>
            <tr>
              <th>Cause</th>
              <th>Downtime</th>
              <th>Stops</th>
            </tr>
          </thead>
          <tbody>
            {summary.byCause.map((row) => (
              <tr key={row.cause}>
                <td>{row.cause}</td>
                <td>{formatMinutes(row.minutes)}</td>
                <td>{row.stopCount}</td>
              </tr>
            ))}
          </tbody>
          <TotalRow summary={summary} />
        </table>
      </section>
    </div>
  );
}

function TotalRow({ summary }: { summary: Summary }) {
  const stopCount = summary.byLine.reduce((sum, row) => sum + row.stopCount, 0);
  return (
    <tfoot>
      <tr>
        <th>Total</th>
        <th>{formatMinutes(summary.totalMinutes)}</th>
        <th>{stopCount}</th>
      </tr>
    </tfoot>
  );
}
