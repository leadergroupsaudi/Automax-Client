import { Link } from "react-router-dom";
import { ShieldOff } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";

export function KpiNoAccess({ message }: { message?: string }) {
  return (
    <EmptyState
      bare
      className="py-20"
      icon={<ShieldOff className="w-12 h-12 text-amber-500" />}
      title="You don't have access to this KPI"
      message={
        message ??
        "Only the KPI's assigned collaborators can open it. Ask the KPI Owner or an administrator to assign you."
      }
      action={
        <Link
          to="/goals/kpi/dictionary"
          className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
        >
          Back to KPI Dictionary
        </Link>
      }
    />
  );
}
