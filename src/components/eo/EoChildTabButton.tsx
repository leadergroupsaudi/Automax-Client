import React from "react";
import { CornerDownRight } from "lucide-react";
import { useEoChildren } from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import type { EoRecordType } from "../../types/eoRecord";

interface Props {
  recordId: string;
  childType: EoRecordType;
  active: boolean;
  onClick: () => void;
}

/**
 * A tab for one child type. Styled apart from the record's own tabs (indigo,
 * inside a tinted group, with a child icon) so it reads as "records under
 * this one", and badged with the server's own total.
 */
export const EoChildTabButton: React.FC<Props> = ({
  recordId,
  childType,
  active,
  onClick,
}) => {
  const localize = useLocalizedField();
  const total = useEoChildren(recordId, 1, childType.id).data?.total_items;
  const name =
    localize(childType as unknown as Record<string, unknown>, "name") ||
    childType.name;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-child-type={childType.key}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
        active
          ? "bg-indigo-600 text-white shadow-sm"
          : "text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20"
      }`}
    >
      <CornerDownRight
        className="w-3.5 h-3.5 rtl:-scale-x-100"
        aria-hidden="true"
      />
      {name}
      {typeof total === "number" && total > 0 && (
        <span
          className={`inline-flex min-w-[1.25rem] justify-center items-center px-1.5 rounded-full text-xs tabular-nums ${
            active ? "bg-white/25" : "bg-indigo-500/15"
          }`}
        >
          {total}
        </span>
      )}
    </button>
  );
};

export default EoChildTabButton;
