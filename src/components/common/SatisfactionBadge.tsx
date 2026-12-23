import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { SatisfactionFlag } from "@/types";

const TONES: Record<SatisfactionFlag, string> = {
  pending:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  satisfied:
    "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  not_satisfied: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  auto_satisfied:
    "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300",
};

interface SatisfactionBadgeProps {
  flag?: SatisfactionFlag;
  className?: string;
}

/** The citizen's evaluation result. Renders nothing for records never evaluated. */
export function SatisfactionBadge({ flag, className }: SatisfactionBadgeProps) {
  const { t } = useTranslation();
  if (!flag || !TONES[flag]) return null;
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium",
        TONES[flag],
        className,
      )}
    >
      {t(`satisfaction.flags.${flag}`)}
    </span>
  );
}
