import React from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle } from "lucide-react";
import { DatePicker } from "@/components/ui/Datepicker";
import Select from "@/components/ui/SelectInput";
import {
  CALL_SORTS,
  QUICK_RANGES,
  quickRangeDates,
  type CallFilters,
  type QuickRange,
  type RangeError,
} from "@/utils/callSearch";

// Phone filters accept digits and a leading + (country code).
const phoneChars = (v: string) =>
  v.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");

const labelClass =
  "block text-[11px] font-medium uppercase tracking-wide text-slate-500 mb-1";
const inputClass =
  "w-full h-[42px] px-3 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary";

interface Props {
  value: CallFilters;
  onChange: (value: CallFilters) => void;
  rangeError: RangeError | null;
}

export const CallSearchFilters: React.FC<Props> = ({
  value,
  onChange,
  rangeError,
}) => {
  const { t } = useTranslation();
  const set = (patch: Partial<CallFilters>) => onChange({ ...value, ...patch });

  const applyRange = (range: string) => {
    if (!range) {
      set({ range: "", startAt: undefined, endAt: undefined });
    } else if (range === "custom") {
      set({ range: "custom" });
    } else {
      const { from, to } = quickRangeDates(range as QuickRange);
      set({ range: range as QuickRange, startAt: from, endAt: to });
    }
  };

  const rangeOptions = [
    ...QUICK_RANGES.map((r) => ({
      label: t(`callCentre.search.ranges.${r}`),
      value: r,
    })),
    { label: t("callCentre.search.ranges.custom"), value: "custom" },
  ];
  const sortOptions = CALL_SORTS.map((s) => ({
    label: t(`callCentre.search.sort.${s}`),
    value: s,
  }));

  return (
    <div className="p-4 border-b border-border space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        <div>
          <span className={labelClass}>{t("callCentre.search.startDate")}</span>
          <DatePicker
            showTime
            value={value.startAt}
            onChange={(d) => set({ startAt: d, range: "custom" })}
            placeholder={t("callCentre.search.startDate")}
          />
        </div>
        <div>
          <span className={labelClass}>{t("callCentre.search.endDate")}</span>
          <DatePicker
            showTime
            defaultTime="23:59"
            value={value.endAt}
            onChange={(d) => set({ endAt: d, range: "custom" })}
            placeholder={t("callCentre.search.endDate")}
          />
        </div>
        <div>
          <span className={labelClass}>
            {t("callCentre.search.quickRange")}
          </span>
          <Select
            clearable
            options={rangeOptions}
            value={value.range}
            onChange={applyRange}
            placeholder={t("callCentre.search.quickRange")}
          />
        </div>
        <div>
          <span className={labelClass}>
            {t("callCentre.search.callerNumber")}
          </span>
          <input
            type="search"
            inputMode="tel"
            dir="ltr"
            value={value.caller}
            onChange={(e) => set({ caller: phoneChars(e.target.value) })}
            aria-label={t("callCentre.search.callerNumber")}
            className={inputClass}
          />
        </div>
        <div>
          <span className={labelClass}>
            {t("callCentre.search.dialedNumber")}
          </span>
          <input
            type="search"
            inputMode="tel"
            dir="ltr"
            value={value.dialed}
            onChange={(e) => set({ dialed: phoneChars(e.target.value) })}
            aria-label={t("callCentre.search.dialedNumber")}
            className={inputClass}
          />
        </div>
        <div>
          <span className={labelClass}>{t("callCentre.search.sortBy")}</span>
          <Select
            options={sortOptions}
            value={value.sort}
            onChange={(s) =>
              set({ sort: (s || "newest") as CallFilters["sort"] })
            }
          />
        </div>
      </div>
      {rangeError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          {t(`callCentre.search.errors.${rangeError}`)}
        </div>
      )}
    </div>
  );
};
