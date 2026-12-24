import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { EoStateBadge } from "./EoStateBadge";
import { useEoLinkedRecords } from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import type { EoWorkflowState } from "../../types/eoRecord";

interface EoLinkedRecordsPanelProps {
  recordId: string;
  linkTypeKey: string;
  typeKey: string;
  stateMap: Map<string, EoWorkflowState>;
}

const headCell =
  "px-4 py-2.5 ltr:text-left rtl:text-right text-xs font-medium text-slate-500 dark:text-slate-400";

export const EoLinkedRecordsPanel: React.FC<EoLinkedRecordsPanelProps> = ({
  recordId,
  linkTypeKey,
  typeKey,
  stateMap,
}) => {
  const { t } = useTranslation();
  const localize = useLocalizedField();
  const query = useEoLinkedRecords(recordId, linkTypeKey);
  const rows = query.data?.data ?? [];

  if (query.isLoading)
    return (
      <div className="flex items-center justify-center py-10">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600" />
      </div>
    );
  if (query.error)
    return (
      <p className="p-5 text-sm text-red-600 dark:text-red-400">
        {t("eo.linked.loadFailed", "The linked records could not be loaded.")}
      </p>
    );
  if (rows.length === 0)
    return (
      <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        {t("eo.linked.empty", "No linked decisions or directives yet.")}
      </p>
    );

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="bg-slate-50 dark:bg-slate-800">
            <th className={headCell}>{t("eo.table.reference", "Reference")}</th>
            <th className={headCell}>{t("eo.table.subject", "Subject")}</th>
            <th className={headCell}>{t("eo.linked.relation", "Relation")}</th>
            <th className={headCell}>{t("eo.table.state", "State")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ record, direction }) => (
            <tr
              key={`${direction}:${record.id}`}
              className="border-b border-slate-100 dark:border-slate-700/30"
            >
              <td className="px-4 py-2.5">
                <Link
                  to={`/eo/${typeKey}/${record.id}`}
                  className="text-sm font-semibold whitespace-nowrap text-blue-600 dark:text-blue-400 hover:underline tabular-nums"
                >
                  {record.reference || record.id.slice(0, 8)}
                </Link>
              </td>
              <td className="px-4 py-2.5 text-sm text-slate-900 dark:text-white">
                {localize(
                  record as unknown as Record<string, unknown>,
                  "subject",
                ) ||
                  record.subject_en ||
                  record.subject_ar ||
                  "-"}
              </td>
              <td className="px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300">
                {direction === "outgoing"
                  ? t("eo.linked.outgoing", "Previous decision / directive")
                  : t("eo.linked.incoming", "Follows this record")}
              </td>
              <td className="px-4 py-2.5">
                <EoStateBadge
                  state={
                    record.state_id ? stateMap.get(record.state_id) : undefined
                  }
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default EoLinkedRecordsPanel;
