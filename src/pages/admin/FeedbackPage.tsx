import { useTranslation } from "react-i18next";
import { MessageSquare } from "lucide-react";
import { FeedbackConfigCard } from "@/components/settings/FeedbackConfigCard";
import { SatisfactionConfigCard } from "@/components/settings/SatisfactionConfigCard";

/** Admin > Feedback module: project-wide feedback settings (config API: feedback/*). */
export function FeedbackPage() {
  const { t } = useTranslation();
  return (
    <div className="container mx-auto p-6 max-w-5xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-linear-to-br from-primary to-accent rounded-xl">
            <MessageSquare className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-[hsl(var(--foreground))]">
              {t("admin.feedback", "Feedback")}
            </h1>
            <p className="text-[hsl(var(--muted-foreground))]">
              {t(
                "settings.feedback.pageDesc",
                "Configure how citizen feedback is handled.",
              )}
            </p>
          </div>
        </div>
      </div>
      <div className="space-y-8">
        <FeedbackConfigCard />
        <SatisfactionConfigCard />
      </div>
    </div>
  );
}
