import React, { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Clock, Calendar } from "lucide-react";
import { toast } from "sonner";
import { shiftApi, type Shift, type ShiftInput } from "../../api/dispatcher";
import { departmentApi } from "../../api/admin";
import { TreeSelect, type TreeNode } from "../../components/ui";
import { Button } from "@/ui/button";
import type { TreeSelectNode } from "../../utils/treeUtils";
import { Section } from "./UnitFormPage";
import { parseApiError } from "./apiError";
import { Input, Checkbox } from "@/components/form";

const WEEK_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
// Backend stores days_of_week in a 20-char column: 5 three-letter codes +
// 4 commas = 19 chars; a 6th day overflows.
const MAX_DAYS = 5;

type Form = {
  department_id: string;
  name: string;
  start_time: string;
  end_time: string;
  days: string[];
  is_active: boolean;
};

const emptyForm = (): Form => ({
  department_id: "",
  name: "",
  start_time: "",
  end_time: "",
  days: [],
  is_active: true,
});

// Server returns "HH:MM:SS" — <input type="time"> wants "HH:MM".
const toTimeInput = (v: string) => (v?.length >= 5 ? v.slice(0, 5) : (v ?? ""));

const toForm = (existing: Shift): Form => ({
  department_id: existing.department_id,
  name: existing.name,
  start_time: toTimeInput(existing.start_time),
  end_time: toTimeInput(existing.end_time),
  days: existing.days_of_week ? existing.days_of_week.split(",") : [],
  is_active: existing.is_active,
});

const toTreeNodes = (data: unknown[] = []): TreeNode[] =>
  data.map((item) => {
    const n = item as {
      id: string;
      name: string;
      name_ar?: string;
      children?: unknown[];
    };
    return {
      id: n.id,
      name: n.name,
      name_ar: n.name_ar ?? undefined,
      children: n.children ? toTreeNodes(n.children) : undefined,
    };
  });

const ShiftFormPageInner: React.FC<{ id?: string; existing?: Shift }> = ({
  id,
  existing,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEdit = !!id;

  const [form, setForm] = useState<Form>(() =>
    existing ? toForm(existing) : emptyForm(),
  );
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>(
    {},
  );

  const { data: departmentsData } = useQuery({
    queryKey: ["admin", "departments", "tree"],
    queryFn: () => departmentApi.getTree(),
  });
  const departmentsTree = useMemo(
    () => toTreeNodes(departmentsData?.data) as unknown as TreeSelectNode[],
    [departmentsData?.data],
  );

  const clearServerError = (field: string) =>
    setServerErrors((s) => ({ ...s, [field]: [] }));

  const missing = {
    department_id: !form.department_id,
    name: !form.name.trim(),
    start_time: !form.start_time,
    end_time: !form.end_time,
    days: form.days.length === 0,
  };
  const sameTimes =
    !!form.start_time && !!form.end_time && form.start_time === form.end_time;
  const isValid = !Object.values(missing).some(Boolean) && !sameTimes;

  const required = t("common.required", "Required");
  const fieldErr = (
    field: keyof typeof missing,
    serverKey = field as string,
  ) =>
    submitted && missing[field]
      ? required
      : serverErrors[serverKey]?.[0] || undefined;

  const goBack = () => navigate("/unit-management/shifts");

  const toggleDay = (d: string) =>
    setForm((f) => {
      const next = new Set(f.days);
      if (next.has(d)) {
        next.delete(d);
      } else if (next.size < MAX_DAYS) {
        next.add(d);
      } else {
        toast.error(
          t("unitManagement.maxDaysReached", "At most 5 days can be selected"),
        );
        return f;
      }
      // Keep canonical week order so API stores "MON,TUE,..." consistently.
      return { ...f, days: WEEK_DAYS.filter((w) => next.has(w)) };
    });

  const buildPayload = (): ShiftInput => ({
    department_id: form.department_id,
    name: form.name.trim(),
    start_time: form.start_time,
    end_time: form.end_time,
    days_of_week: form.days.join(","),
    is_active: form.is_active,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      isEdit
        ? shiftApi.update(id!, buildPayload())
        : shiftApi.create(buildPayload()),
    onSuccess: () => {
      toast.success(
        isEdit
          ? t("unitManagement.shiftUpdated", "Shift updated")
          : t("unitManagement.shiftCreated", "Shift created"),
      );
      queryClient.invalidateQueries({ queryKey: ["dispatcher", "shifts"] });
      goBack();
    },
    onError: (e) => {
      const { status, message, fields } = parseApiError(e);
      if (status === 409) {
        setServerErrors({});
        toast.error(
          message ||
            t(
              "unitManagement.shiftNameExists",
              "A shift with this name already exists",
            ),
        );
      } else {
        setServerErrors(fields);
        toast.error(
          message ||
            t("unitManagement.shiftSaveFailed", "Could not save the shift"),
        );
      }
    },
  });

  const onSave = () => {
    setSubmitted(true);
    if (isValid) saveMutation.mutate();
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3">
        <button
          onClick={goBack}
          title={t("unitManagement.backToShifts", "Back to shifts")}
          className="p-2 rounded-lg text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
            {isEdit
              ? t("unitManagement.editShift", "Edit Shift")
              : t("unitManagement.newShift", "New Shift")}
          </h1>
          <p className="text-sm text-[hsl(var(--muted-foreground))]">
            {t(
              "unitManagement.shiftFormSubtitle",
              "Duty windows a driver can be scheduled on",
            )}
          </p>
        </div>
      </div>

      <Section
        icon={Clock}
        title={t("unitManagement.shiftDetails", "Shift Details")}
      >
        <TreeSelect
          label={t("unitManagement.department", "Department")}
          required
          data={departmentsTree}
          value={form.department_id}
          onChange={(v) => {
            setForm((f) => ({ ...f, department_id: v }));
            clearServerError("department_id");
          }}
          placeholder={t(
            "unitManagement.selectDepartment",
            "Select department",
          )}
          error={fieldErr("department_id")}
        />
        <Input
          label={t("unitManagement.shiftName", "Shift Name")}
          required
          maxLength={100}
          value={form.name}
          onChange={(e) => {
            setForm((f) => ({ ...f, name: e.target.value }));
            clearServerError("name");
          }}
          error={fieldErr("name")}
        />
        <Input
          label={t("unitManagement.startTime", "Start Time")}
          required
          type="time"
          value={form.start_time}
          onChange={(e) => {
            setForm((f) => ({ ...f, start_time: e.target.value }));
            clearServerError("start_time");
          }}
          error={
            fieldErr("start_time") ||
            (submitted && sameTimes
              ? t(
                  "unitManagement.timesMustDiffer",
                  "Start and end times must differ",
                )
              : undefined)
          }
        />
        <Input
          label={t("unitManagement.endTime", "End Time")}
          required
          type="time"
          value={form.end_time}
          onChange={(e) => {
            setForm((f) => ({ ...f, end_time: e.target.value }));
            clearServerError("end_time");
          }}
          error={fieldErr("end_time")}
        />
        <div className="md:col-span-2 xl:col-span-3">
          <Checkbox
            label={t("unitManagement.active", "Active")}
            checked={form.is_active}
            onChange={(checked) =>
              setForm((f) => ({ ...f, is_active: checked }))
            }
          />
        </div>
      </Section>

      <Section
        icon={Calendar}
        title={t("unitManagement.daysOfWeek", "Days of Week")}
        subtitle={t(
          "unitManagement.daysOfWeekSubtitle",
          "Pick up to 5 days this shift is active",
        )}
      >
        <div className="md:col-span-2 xl:col-span-3">
          <div className="flex flex-wrap gap-2">
            {WEEK_DAYS.map((d) => {
              const selected = form.days.includes(d);
              const atLimit = !selected && form.days.length >= MAX_DAYS;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  disabled={atLimit}
                  className={
                    selected
                      ? "px-3 py-1.5 rounded-lg text-sm font-medium bg-[hsl(var(--primary))] text-white"
                      : atLimit
                        ? "px-3 py-1.5 rounded-lg text-sm bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] opacity-50 cursor-not-allowed"
                        : "px-3 py-1.5 rounded-lg text-sm bg-[hsl(var(--muted))] text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted)/0.7)]"
                  }
                >
                  {t(`unitManagement.day.${d}`, d)}
                </button>
              );
            })}
          </div>
          {submitted && missing.days && (
            <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
              {t(
                "unitManagement.selectAtLeastOneDay",
                "Select at least one day",
              )}
            </p>
          )}
          <p className="mt-2 text-xs text-[hsl(var(--muted-foreground))]">
            {form.days.length} / {MAX_DAYS}
          </p>
        </div>
      </Section>

      <div className="flex justify-end gap-3 pb-6">
        <Button size="xl" variant="outline" onClick={goBack}>
          {t("common.cancel", "Cancel")}
        </Button>
        <Button size="xl" onClick={onSave} loading={saveMutation.isPending}>
          {t("common.save", "Save")}
        </Button>
      </div>
    </div>
  );
};

export const ShiftFormPage: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { data: existing, isLoading } = useQuery({
    queryKey: ["dispatcher", "shifts", "detail", id],
    queryFn: () => shiftApi.get(id!),
    enabled: !!id,
  });

  if (id && isLoading) {
    return (
      <div className="p-12 text-center text-[hsl(var(--muted-foreground))]">
        {t("common.loading", "Loading...")}
      </div>
    );
  }

  return <ShiftFormPageInner key={id ?? "new"} id={id} existing={existing} />;
};
