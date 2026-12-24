import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useEoEffectiveFields } from "../../hooks/useEoRecords";
import { flattenRecordValues } from "../../lib/eoFields";
import { EoFieldValue } from "./EoFieldValue";
import { EoStateBadge } from "./EoStateBadge";
import type { EoRecord, EoWorkflowState } from "../../types/eoRecord";

interface EoObstacleLogProps {
  obstacles: EoRecord[];
  obstacleTypeId: string;
  assignments: EoRecord[];
  stateMap: Map<string, EoWorkflowState>;
}

const headerCell =
  "px-4 py-2.5 whitespace-nowrap ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400";

const secondLine =
  "flex flex-wrap items-center text-xs text-slate-500 dark:text-slate-400 [&_span]:text-xs [&_span]:text-slate-500 dark:[&_span]:text-slate-400";

export const EoObstacleLog: React.FC<EoObstacleLogProps> = ({
  obstacles,
  obstacleTypeId,
  assignments,
  stateMap,
}) => {
  const { t } = useTranslation();
  const { fields } = useEoEffectiveFields(obstacleTypeId);
  const fieldByKey = useMemo(
    () => new Map(fields.map((f) => [f.key, f])),
    [fields],
  );
  const assignmentById = useMemo(
    () => new Map(assignments.map((a) => [a.id, a])),
    [assignments],
  );
  const showAssignment = assignments.length > 0;

  const show = (
    record: EoRecord,
    values: Record<string, unknown>,
    key: string,
    compact = true,
  ) => {
    const field = fieldByKey.get(key);
    const value = values[key];
    if (!field || value === undefined || value === null || value === "")
      return null;
    return (
      <EoFieldValue
        field={field}
        value={value}
        compact={compact}
        recordId={record.id}
      />
    );
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="bg-slate-50 dark:bg-slate-800">
            <th className={headerCell}>
              {t("eo.table.reference", "Reference")}
            </th>
            <th className={headerCell}>{t("eo.obstacle.impact", "Impact")}</th>
            {showAssignment && (
              <th className={headerCell}>
                {t("eo.create.assignment", "Assignment")}
              </th>
            )}
            <th className={headerCell}>{t("eo.table.state", "State")}</th>
            <th className={headerCell}>
              {t("eo.obstacle.raisedOn", "Raised on")}
            </th>
            <th className={headerCell}>
              {t("eo.obstacle.actionDate", "Action Date")}
            </th>
          </tr>
        </thead>
        <tbody>
          {obstacles.map((obstacle) => {
            const values = flattenRecordValues(obstacle);
            const assignment = obstacle.parent_record_id
              ? assignmentById.get(obstacle.parent_record_id)
              : undefined;
            const type = show(obstacle, values, "obstacle_type");
            const reason = show(obstacle, values, "delay_reason");
            return (
              <tr
                key={obstacle.id}
                className="border-b border-slate-100 dark:border-slate-700/30 last:border-b-0 align-top text-sm text-slate-700 dark:text-slate-300"
              >
                <td className="px-4 py-3 whitespace-nowrap">
                  <Link
                    to={`/eo/eo_obstacle/${obstacle.id}`}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                  >
                    {obstacle.reference || obstacle.id.slice(0, 8)}
                  </Link>
                </td>
                <td className="px-4 py-3 min-w-[16rem]">
                  <div className="line-clamp-2">
                    {show(obstacle, values, "blocker_impact", false) ?? "-"}
                  </div>
                  {(type || reason) && (
                    <div className={`mt-0.5 gap-x-1.5 ${secondLine}`}>
                      {type}
                      {type && reason && <span aria-hidden="true">·</span>}
                      {reason}
                    </div>
                  )}
                </td>
                {showAssignment && (
                  <td className="px-4 py-3 whitespace-nowrap">
                    {assignment ? (
                      <Link
                        to={`/eo/eo_assignment/${assignment.id}`}
                        className="text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                      >
                        {assignment.reference}
                      </Link>
                    ) : (
                      "-"
                    )}
                  </td>
                )}
                <td className="px-4 py-3">
                  <EoStateBadge
                    state={
                      obstacle.state_id
                        ? stateMap.get(obstacle.state_id)
                        : undefined
                    }
                  />
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {show(obstacle, values, "raised_on") ?? "-"}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {show(obstacle, values, "actioned_on") ?? "-"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default EoObstacleLog;
