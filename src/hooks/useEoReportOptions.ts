import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { PERMISSIONS } from "../constants/permissions";
import { useEoRecordTypes, useEoStateMap } from "./useEoRecords";
import { usePermissions } from "./usePermissions";

const PRIORITIES = ["critical", "urgent", "high", "medium", "normal", "low"];

/** Drop-down lists for the EO Records report filters. */
export function useEoReportOptions() {
  const { t, i18n } = useTranslation();
  const { hasPermission } = usePermissions();
  const typesQuery = useEoRecordTypes(hasPermission(PERMISSIONS.EO_VIEW));

  const types = useMemo(
    () =>
      (typesQuery.data?.data ?? []).filter(
        (rt) => !rt.is_abstract && rt.is_active,
      ),
    [typesQuery.data],
  );

  const workflowIds = useMemo(
    () => [...new Set(types.map((rt) => rt.workflow_id ?? ""))].filter(Boolean),
    [types],
  );
  const stateMap = useEoStateMap(workflowIds);

  return useMemo(() => {
    const label = (item: { name: string; name_ar?: string }) =>
      i18n.language === "ar" && item.name_ar ? item.name_ar : item.name;

    // Many types have the same status name, like Closed. Show it once.
    const states = new Map<string, string>();
    stateMap.forEach((state) => {
      if (!states.has(state.name)) states.set(state.name, label(state));
    });

    return {
      eoRecordTypes: types.map((rt) => ({ value: rt.id, label: label(rt) })),
      eoStates: [...states].map(([value, label]) => ({ value, label })),
      eoPriorities: PRIORITIES.map((p) => ({
        value: p,
        label: t(`eo.priority.${p}`),
      })),
    };
  }, [types, stateMap, t, i18n.language]);
}
