import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";
import { Card } from "@/components/ui";

/** Incident actions a draft doesn't have yet, shown disabled with the reason. */
export function DraftWorkflowActions() {
  const { t } = useTranslation();
  const actions = [
    t("drafts.actionChangeStatus", "Change status"),
    t("drafts.actionAssign", "Assign / Reassign"),
    t("drafts.actionEscalate", "Escalate"),
  ];
  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold">
        {t("drafts.workflowActions", "Workflow actions")}
      </h2>
      <p className="text-sm text-[hsl(var(--muted-foreground))] mt-1 mb-4">
        {t(
          "drafts.availableAfterPublish",
          "Available after the draft is published as an incident.",
        )}
      </p>
      <div className="space-y-2">
        {actions.map((label) => (
          <button
            key={label}
            type="button"
            disabled
            title={t(
              "drafts.availableAfterPublish",
              "Available after the draft is published as an incident.",
            )}
            className="w-full flex items-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-[hsl(var(--border))] text-sm text-[hsl(var(--muted-foreground))] cursor-not-allowed opacity-70"
          >
            <Lock className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>
    </Card>
  );
}
