import { useTranslation } from "react-i18next";
import type {
  SatisfactionSettingsFields,
  SatisfactionTimerUnit,
  WorkflowTransitionTriggerRequest,
} from "@/api/integration";
import type { WorkflowState } from "@/types";

const inputCls =
  "w-full px-3 py-2 bg-[hsl(var(--background))] border border-[hsl(var(--border))] rounded-lg text-[hsl(var(--foreground))] text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))] transition-colors";
const labelCls =
  "block text-sm font-medium text-[hsl(var(--foreground))] mb-1.5";

const TIMER_UNITS: SatisfactionTimerUnit[] = ["minutes", "hours", "days"];
const DEFAULT_FLAGS: SatisfactionSettingsFields["default_flag"][] = [
  "auto_satisfied",
  "satisfied",
  "not_satisfied",
];

interface SatisfactionSettingsProps {
  value: WorkflowTransitionTriggerRequest;
  states: WorkflowState[];
  /** Another trigger on this transition already evaluates; only one may. */
  isTaken: boolean;
  onChange: (value: WorkflowTransitionTriggerRequest) => void;
}

export function SatisfactionSettings({
  value,
  states,
  isTaken,
  onChange,
}: SatisfactionSettingsProps) {
  const { t, i18n } = useTranslation();
  const isEnabled = !!value.satisfaction_enabled;
  const set = (patch: Partial<SatisfactionSettingsFields>) =>
    onChange({ ...value, ...patch });
  const stateName = (state: WorkflowState) =>
    (i18n.language.startsWith("ar") && state.name_ar) || state.name;

  const stateSelect = (
    field: "final_state_id" | "not_satisfied_state_id",
    label: string,
  ) => (
    <label className="block">
      <span className={labelCls}>
        {label} <span className="text-[hsl(var(--destructive))]">*</span>
      </span>
      <select
        value={value[field] ?? ""}
        onChange={(e) => set({ [field]: e.target.value })}
        className={inputCls}
      >
        <option value="">{t("satisfaction.settings.selectState")}</option>
        {states.map((state) => (
          <option key={state.id} value={state.id}>
            {stateName(state)}
          </option>
        ))}
      </select>
    </label>
  );

  const toggle = (
    checked: boolean,
    label: string,
    onToggle: () => void,
    disabled = false,
  ) => (
    <div className="flex items-center gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={onToggle}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-[hsl(var(--primary))]" : "bg-[hsl(var(--muted))]"}`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-[18px] rtl:-translate-x-[18px]" : "translate-x-[3px] rtl:-translate-x-[3px]"}`}
        />
      </button>
      <span className="text-sm text-[hsl(var(--foreground))]">{label}</span>
    </div>
  );

  return (
    <fieldset className="space-y-4 rounded-lg border border-[hsl(var(--border))] p-4">
      {toggle(
        isEnabled,
        t("satisfaction.settings.enable"),
        () => set({ satisfaction_enabled: !isEnabled }),
        isTaken && !isEnabled,
      )}
      <p className="text-xs text-[hsl(var(--muted-foreground))]">
        {isTaken && !isEnabled
          ? t("satisfaction.settings.taken")
          : t("satisfaction.settings.enableHint")}
      </p>

      {isEnabled && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <span className={labelCls}>
                {t("satisfaction.settings.timer")}
              </span>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  aria-label={t("satisfaction.settings.timer")}
                  value={value.timer_value || ""}
                  onChange={(e) =>
                    set({ timer_value: parseInt(e.target.value, 10) || 0 })
                  }
                  className={`${inputCls} !w-24 shrink-0`}
                />
                <select
                  aria-label={t("satisfaction.settings.timerUnit")}
                  value={value.timer_unit}
                  onChange={(e) =>
                    set({
                      timer_unit: e.target.value as SatisfactionTimerUnit,
                    })
                  }
                  className={inputCls}
                >
                  {TIMER_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {t(`satisfaction.units.${unit}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="block">
              <span className={labelCls}>
                {t("satisfaction.settings.maxAttempts")}
              </span>
              <input
                type="number"
                min={1}
                value={value.max_attempts || ""}
                onChange={(e) =>
                  set({ max_attempts: parseInt(e.target.value, 10) || 0 })
                }
                className={inputCls}
              />
            </label>
            <label className="block md:col-span-2">
              <span className={labelCls}>
                {t("satisfaction.settings.defaultFlag")}
              </span>
              <select
                value={value.default_flag}
                onChange={(e) =>
                  set({
                    default_flag: e.target
                      .value as SatisfactionSettingsFields["default_flag"],
                  })
                }
                className={inputCls}
              >
                {DEFAULT_FLAGS.map((flag) => (
                  <option key={flag} value={flag}>
                    {t(`satisfaction.flags.${flag}`)}
                  </option>
                ))}
              </select>
            </label>
            <div className="md:col-span-2">
              {toggle(
                !!value.auto_complete,
                t("satisfaction.settings.autoComplete"),
                () => set({ auto_complete: !value.auto_complete }),
              )}
            </div>
            {stateSelect(
              "final_state_id",
              t("satisfaction.settings.finalState"),
            )}
            {stateSelect(
              "not_satisfied_state_id",
              t("satisfaction.settings.notSatisfiedState"),
            )}
          </div>
          <p className="text-xs text-[hsl(var(--muted-foreground))]">
            {t("satisfaction.settings.transitionsHint")}
          </p>
        </>
      )}
    </fieldset>
  );
}
