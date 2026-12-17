import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui";

interface Props {
  dirty: boolean;
  saving: boolean;
  /** Blocks saving (still loading, invalid input). */
  disabled?: boolean;
  saveLabel: string;
  onSave: () => void;
  onCancel: () => void;
}

/** Save / Cancel row for a settings card saved through the config API. */
export function ConfigCardActions({
  dirty,
  saving,
  disabled,
  saveLabel,
  onSave,
  onCancel,
}: Props) {
  const { t } = useTranslation();
  return (
    <div className="mt-6 pt-4 border-t border-[hsl(var(--border))] flex justify-end gap-2">
      {dirty && (
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={onCancel}
        >
          {t("common.cancel")}
        </Button>
      )}
      <Button
        type="button"
        disabled={!dirty || disabled}
        isLoading={saving}
        onClick={onSave}
      >
        {saveLabel}
      </Button>
    </div>
  );
}
