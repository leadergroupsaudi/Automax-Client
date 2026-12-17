import type { TFunction } from "i18next";
import { toast } from "sonner";
import type { ZetronAlarmReport } from "../../api/dispatcher";

/**
 * Shows the Zetron fire-station alarm outcome. Nothing is shown when the
 * report is missing (Zetron alarm not enabled on the backend).
 * Returns true when every station was alarmed.
 */
export function showZetronAlarmResult(
  report: ZetronAlarmReport | undefined,
  t: TFunction,
): boolean {
  if (!report) return true;
  if (report.failed === 0) {
    toast.success(
      t(
        "dispatcher.zetronAlarmSent",
        "Zetron alarm sent to {{count}} fire station(s)",
        { count: report.sent },
      ),
    );
    return true;
  }
  const failed = report.results.filter((r) => r.status === "failed");
  toast.error(
    t(
      "dispatcher.zetronAlarmFailed",
      "Zetron alarm failed for {{failed}} of {{total}} fire station(s)",
      { failed: report.failed, total: report.results.length },
    ),
    {
      duration: 15000,
      description: (
        <ul className="mt-1 list-disc ps-4">
          {failed.map((r) => (
            <li key={r.station_id}>
              <span className="font-medium">
                {r.station_name || r.station_id}
              </span>
              {r.error ? `: ${r.error}` : null}
            </li>
          ))}
        </ul>
      ),
    },
  );
  return false;
}
