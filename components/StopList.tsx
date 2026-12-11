import type { Stop } from "@/lib/domain/schemas";
import { formatDateTime, formatDuration } from "@/lib/domain/format";
import { CloseStopForm } from "./CloseStopForm";

export function StopList({ stops }: { stops: Stop[] }) {
  if (stops.length === 0) return <p>No stops logged.</p>;

  return (
    <table>
      <thead>
        <tr>
          <th>Line</th>
          <th>Start</th>
          <th>End</th>
          <th>Duration</th>
          <th>Cause</th>
          <th>Comment</th>
        </tr>
      </thead>
      <tbody>
        {stops.map((stop) => (
          <tr key={stop.id}>
            <td>Line {stop.line}</td>
            <td>{formatDateTime(stop.startedAt)}</td>
            <td>
              {stop.endedAt ? (
                formatDateTime(stop.endedAt)
              ) : (
                <CloseStopForm stopId={stop.id} />
              )}
            </td>
            <td>
              {stop.endedAt
                ? formatDuration(
                    Date.parse(stop.endedAt) - Date.parse(stop.startedAt),
                  )
                : "—"}
            </td>
            <td>{stop.cause}</td>
            <td>{stop.comment ?? ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
