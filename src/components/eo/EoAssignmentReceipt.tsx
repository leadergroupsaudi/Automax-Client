import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { useEoTransitions, eoKeys } from "../../hooks/useEoRecords";
import { EoTransitionModal } from "./EoTransitionModal";
import { EoFieldValue } from "./EoFieldValue";
import type { EoFieldDefinition, EoRecord } from "../../types/eoRecord";
import { eoAssignmentPeople } from "../../lib/eoAssignment";
import { flattenRecordValues } from "../../lib/eoFields";

export const EO_ASSIGNMENT_TYPE_KEY = "eo_assignment";

interface EoAssignmentReceiptProps {
  assignment: EoRecord;
  receiptDate: unknown;
  dateField?: EoFieldDefinition;
}

export const EoAssignmentReceiptStatus: React.FC<EoAssignmentReceiptProps> = ({
  receiptDate,
  dateField,
  assignment,
}) => {
  const { t } = useTranslation();
  if (receiptDate === null || receiptDate === undefined || receiptDate === "") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-900/20 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
        {t("eo.detail.receiptPending", "⚠ Pending Receipt")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-900/20 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
      {t("eo.detail.receiptReceived", "✓ Received")}{" "}
      {dateField ? (
        <EoFieldValue
          field={dateField}
          value={receiptDate}
          compact
          recordId={assignment.id}
        />
      ) : (
        String(receiptDate)
      )}
    </span>
  );
};

interface EoConfirmReceiptButtonProps {
  assignment: EoRecord;
  recordName: string;
  fields: EoFieldDefinition[];
}

export const EoConfirmReceiptButton: React.FC<EoConfirmReceiptButtonProps> = ({
  assignment,
  recordName,
  fields,
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const transitionsQuery = useEoTransitions(open ? assignment.id : "");
  const people = eoAssignmentPeople(
    EO_ASSIGNMENT_TYPE_KEY,
    flattenRecordValues(assignment),
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
      >
        {t("eo.detail.confirmReceipt", "Confirm receipt")}
      </button>
      {open && (
        <EoTransitionModal
          recordId={assignment.id}
          recordName={recordName}
          transitions={transitionsQuery.data?.data ?? []}
          transitionsQuery={transitionsQuery}
          fields={fields}
          usersOfBody={people.usersOfBody}
          defaults={people.defaults}
          isOpen={open}
          onClose={() => {
            setOpen(false);
            void queryClient.invalidateQueries({ queryKey: eoKeys.all });
          }}
        />
      )}
    </>
  );
};
