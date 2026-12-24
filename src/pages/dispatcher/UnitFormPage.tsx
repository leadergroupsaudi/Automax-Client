import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { format, startOfToday } from "date-fns";
import {
  ArrowLeft,
  Truck,
  UserRound,
  Radio,
  MapPin,
  MessageSquare,
  MessagesSquare,
  CreditCard,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  unitTypeApi,
  servicePointApi,
  resourceApi,
  shiftApi,
  shiftAssignmentApi,
  RESOURCE_STATUSES,
  type Resource,
  type ResourceInput,
  type ResourceStatus,
  type ShiftAssignment,
  type ShiftAssignmentInput,
} from "../../api/dispatcher";
import {
  Button,
  Input,
  Select,
  Textarea,
  TreeSelect,
  MultiTreeSelect,
  MultiSelect,
  type TreeNode,
} from "../../components/ui";
import { DatePicker } from "../../components/ui/Datepicker";
import { userApi, locationApi, classificationApi } from "../../api/admin";
import type { TreeSelectNode } from "../../utils/treeUtils";
import type { User } from "../../types";
import { parseApiError } from "./apiError";
import { bookedCrew, dutyBounds, sameLocalDay } from "./shiftCrew";
import {
  UNIT_FIELD_RULES,
  breaksUnitRule,
  type UnitRuleField,
} from "./unitFieldRules";

type Form = {
  name: string;
  alternate_name: string;
  unique_id: string;
  chassis_number: string;
  plate_number: string;
  resource_type_id: string;
  service_point_id: string;
  radio_id: string;
  call_code: string;
  status: ResourceStatus;
  is_active: boolean;
  active_till_date?: Date;
  description: string;
  location_id: string;
  classification_ids: string[];
  driver_user_ids: string[];
  shift_id: string;
  shift_date?: Date;
  partner_user_ids: string[];
  gprs: string;
  sms: string;
  sms_vip: string;
  sim: string;
};

const emptyForm: Form = {
  name: "",
  alternate_name: "",
  unique_id: "",
  chassis_number: "",
  plate_number: "",
  resource_type_id: "",
  service_point_id: "",
  radio_id: "",
  call_code: "",
  status: "available",
  is_active: true,
  active_till_date: undefined,
  description: "",
  location_id: "",
  classification_ids: [],
  driver_user_ids: [],
  shift_id: "",
  shift_date: undefined,
  partner_user_ids: [],
  gprs: "",
  sms: "",
  sms_vip: "",
  sim: "",
};

const toTreeNodes = (data: unknown[] = []): TreeNode[] =>
  data.map((item) => {
    const n = item as {
      id: string;
      name: string;
      name_ar?: string;
      types?: string[];
      children?: unknown[];
    };
    return {
      id: n.id,
      name: n.name,
      name_ar: n.name_ar ?? undefined,
      types: n.types,
      children: n.children ? toTreeNodes(n.children) : undefined,
    };
  });

/** id → name for every node of a tree. */
const nameIndex = (nodes: TreeNode[], out = new Map<string, string>()) => {
  nodes.forEach((n) => {
    out.set(n.id, n.name);
    if (n.children) nameIndex(n.children, out);
  });
  return out;
};

/**
 * Prefers the plural field (array of ids). Falls back to the singular field
 * which the backend may return as either a single id or an array.
 */
const toIdArray = (
  plural: string[] | null | undefined,
  singular: string | string[] | null | undefined,
): string[] => {
  if (plural && plural.length > 0) return plural;
  if (Array.isArray(singular)) return singular;
  if (typeof singular === "string" && singular) return [singular];
  return [];
};

const toForm = (existing: Resource): Form => ({
  ...emptyForm,
  name: existing.name,
  alternate_name: existing.alternate_name ?? "",
  unique_id: existing.unique_id ?? "",
  chassis_number: existing.chassis_number ?? "",
  plate_number: existing.plate_number ?? "",
  resource_type_id: existing.resource_type_id,
  service_point_id: existing.service_point_id ?? "",
  radio_id: existing.radio_id ?? "",
  call_code: existing.call_code ?? "",
  status: existing.status ?? "available",
  is_active: existing.is_active ?? true,
  active_till_date: existing.active_till_date
    ? new Date(`${existing.active_till_date}T00:00:00`)
    : undefined,
  description: existing.description ?? "",
  location_id: existing.location_id ?? "",
  classification_ids: existing.classification_ids ?? [],
  driver_user_ids: toIdArray(existing.driver_user_ids, existing.driver_user_id),
  shift_id: existing.shift_id ?? "",
  partner_user_ids: toIdArray(
    existing.partner_user_ids,
    existing.partner_user_id,
  ),
  gprs: existing.gprs ?? "",
  sms: existing.sms ?? "",
  sms_vip: existing.sms_vip ?? "",
  sim: existing.sim ?? "",
});

export const Section: React.FC<{
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  grouped?: boolean;
  children: React.ReactNode;
}> = ({ icon: Icon, title, subtitle, grouped, children }) => (
  <section className="bg-[hsl(var(--card))] rounded-xl border border-[hsl(var(--border))] shadow-sm">
    <div className="flex items-center gap-3 px-6 py-4 border-b border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)] rounded-t-xl">
      <div className="p-2 rounded-lg bg-[hsl(var(--primary)/0.1)]">
        <Icon className="w-4 h-4 text-[hsl(var(--primary))]" />
      </div>
      <div>
        <h2 className="text-sm font-semibold text-[hsl(var(--foreground))]">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-[hsl(var(--muted-foreground))]">
            {subtitle}
          </p>
        )}
      </div>
    </div>
    {grouped ? (
      <div className="divide-y divide-[hsl(var(--border))]">{children}</div>
    ) : (
      <div className="p-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {children}
      </div>
    )}
  </section>
);

const SubGroup: React.FC<{
  icon: LucideIcon;
  title: string;
  accent: string;
  children: React.ReactNode;
}> = ({ icon: Icon, title, accent, children }) => (
  <div className="p-6 flex flex-col md:flex-row gap-4 md:gap-8">
    <div className="md:w-44 shrink-0 flex md:flex-col items-center md:items-start gap-3">
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center"
        style={{ backgroundColor: `${accent}1f`, color: accent }}
      >
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-semibold text-[hsl(var(--foreground))]">
        {title}
      </h3>
    </div>
    <div className="flex-1 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {children}
    </div>
  </div>
);

const blankToNull = (v: string) => (v.trim() ? v.trim() : null);

const clockLabel = (value: string) => value.slice(0, 5);

const isOpenStatus = (row: ShiftAssignment) =>
  row.status === "active" || row.status === "scheduled";

/**
 * Every open assignment for this (unit, shift, day). Used to reconcile the
 * multi-driver form against existing rows on save. Returns [] when shift or
 * day isn't set so that clearing those fields cannot clobber unrelated duties.
 */
const assignmentsForSave = (
  rows: ShiftAssignment[],
  resourceId: string,
  shiftId: string,
  day: Date | undefined,
): ShiftAssignment[] => {
  if (!shiftId || !day) return [];
  return rows.filter(
    (row) =>
      row.resource_id === resourceId &&
      row.shift_id === shiftId &&
      isOpenStatus(row) &&
      !!row.start_at &&
      sameLocalDay(row.start_at, day),
  );
};

/**
 * The assignment to PREFILL the form from on edit-page load: looser matching
 * because the form state is still empty and we're just trying to show
 * something sensible. Prefers active over scheduled.
 */
const assignmentForPrefill = (
  rows: ShiftAssignment[],
  resourceId: string,
): ShiftAssignment | undefined => {
  const open = rows.filter(
    (row) => row.resource_id === resourceId && isOpenStatus(row),
  );
  return open.find((row) => row.status === "active") ?? open[0];
};

const UnitFormInner: React.FC<{ id?: string; existing?: Resource }> = ({
  id,
  existing,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEdit = !!id;
  const [form, setForm] = useState<Form>(() =>
    existing ? toForm(existing) : emptyForm,
  );
  const [submitted, setSubmitted] = useState(false);
  // Fields the user has interacted with (typed into or blurred out of). Lets
  // required-field errors fire as soon as a field is touched instead of only
  // after submit. Format-rule errors (`ruleErr`) already fire on every keystroke.
  const [touched, setTouched] = useState<Partial<Record<keyof Form, boolean>>>(
    {},
  );
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>(
    {},
  );

  const { data: unitTypes = [] } = useQuery({
    queryKey: ["dispatcher", "unit-types", "all"],
    queryFn: unitTypeApi.all,
  });
  const { data: stations = [] } = useQuery({
    queryKey: ["dispatcher", "fire-stations", "all"],
    queryFn: servicePointApi.all,
  });
  const { data: usersData } = useQuery({
    queryKey: ["admin", "users", "dispatcher-drivers"],
    queryFn: () => userApi.list(1, 100),
  });
  const { data: locationsData } = useQuery({
    queryKey: ["admin", "locations", "tree"],
    queryFn: () => locationApi.getTree(),
  });
  const { data: classificationsData } = useQuery({
    queryKey: ["admin", "classifications", "tree"],
    queryFn: () => classificationApi.getTree(),
  });
  const { data: shifts = [] } = useQuery({
    queryKey: ["dispatcher", "shifts"],
    queryFn: shiftApi.list,
  });
  const { data: assignments = [] } = useQuery({
    queryKey: ["dispatcher", "shift-assignments"],
    queryFn: shiftAssignmentApi.list,
  });
  const { data: units = [] } = useQuery({
    queryKey: ["dispatcher", "resources", "all"],
    queryFn: resourceApi.all,
  });
  const appliedAssignment = useRef(false);

  useEffect(() => {
    if (!isEdit || !id || appliedAssignment.current) return;
    // Wait until we actually have assignments to look at. Without this guard
    // the ref flipped on the first (empty) render and the later-arriving
    // data was ignored, leaving the edit form with no prefilled crew.
    if (assignments.length === 0) return;
    const row = assignmentForPrefill(assignments, id);
    if (!row) return;
    appliedAssignment.current = true;
    setForm((current) => ({
      ...current,
      shift_id: current.shift_id || row.shift_id || "",
      shift_date:
        current.shift_date ??
        (row.start_at ? new Date(row.start_at) : undefined),
      driver_user_ids: current.driver_user_ids.length
        ? current.driver_user_ids
        : [row.user_id],
      partner_user_ids: current.partner_user_ids.length
        ? current.partner_user_ids
        : row.partner_user_id
          ? [row.partner_user_id]
          : [],
    }));
  }, [assignments, id, isEdit]);

  const users: User[] = usersData?.data ?? [];
  const userOptions = users.map((u) => ({
    value: u.id,
    label: `${u.first_name ?? ""} ${u.last_name ?? ""}`.trim() || u.username,
  }));
  const locationsTree = useMemo(
    () => toTreeNodes(locationsData?.data),
    [locationsData?.data],
  );
  const classificationsTree = useMemo(
    () => toTreeNodes(classificationsData?.data),
    [classificationsData?.data],
  );

  const markTouched = (k: keyof Form) =>
    setTouched((tc) => (tc[k] ? tc : { ...tc, [k]: true }));
  const set =
    <K extends keyof Form>(k: K) =>
    (v: Form[K]) => {
      setForm((f) => ({ ...f, [k]: v }));
      setServerErrors((s) => ({ ...s, [k]: [] }));
      markTouched(k);
    };
  // Blur handler: mark the field touched even if the user tabs away empty.
  const blur = (k: keyof Form) => () => markTouched(k);
  const text = (k: keyof Form) => (e: { target: { value: string } }) =>
    set(k)(e.target.value as never);
  const upperText =
    (k: "chassis_number" | "plate_number") =>
    (e: { target: { value: string } }) =>
      set(k)(e.target.value.toUpperCase());
  // Digits-only: silently drop anything that isn't 0-9. Prevents a validation
  // error flash when the user hits a letter — nothing happens instead.
  const digitsText = (k: "unique_id") => (e: { target: { value: string } }) =>
    set(k)(e.target.value.replace(/\D/g, ""));

  const missing = {
    name: !form.name.trim(),
    unique_id: !form.unique_id.trim(),
    chassis_number: !form.chassis_number.trim(),
    plate_number: !form.plate_number.trim(),
    resource_type_id: !form.resource_type_id,
    location_id: !form.location_id,
    classification_ids: form.classification_ids.length === 0,
  };
  const partnerNeedsDriver =
    form.partner_user_ids.length > 0 && form.driver_user_ids.length === 0;
  const shiftDateMissing = !!form.shift_id && !form.shift_date;
  // A duty cannot start in the past. Backstop in case the picker was bypassed
  // (keyboard entry, migrated existing form value, etc.).
  // Only reject past dates if the USER picked them. A legacy past date
  // prefilled from an existing assignment must not block saves to unrelated
  // fields like name or plate_number.
  const shiftDateInPast =
    !!touched.shift_date &&
    !!form.shift_date &&
    form.shift_date < startOfToday();
  const booked = useMemo(
    () => bookedCrew(units, assignments, form.shift_id, form.shift_date, id),
    [units, assignments, form.shift_id, form.shift_date, id],
  );

  // Only prune pre-selected crew AFTER the user has actually interacted with
  // the Shift or Date field this session. On initial edit-page load, the
  // existing values on the resource should stay visible even if somebody else
  // happens to also be assigned to the same shift+day — otherwise the form
  // would silently clear the user's own saved data within a second of landing
  // on the page.
  const shiftOrDateTouched = !!touched.shift_id || !!touched.shift_date;
  useEffect(() => {
    if (!shiftOrDateTouched) return;
    setForm((current) => {
      const driver_user_ids = current.driver_user_ids.filter(
        (userId) => !booked.has(userId),
      );
      const partner_user_ids = current.partner_user_ids.filter(
        (userId) => !booked.has(userId),
      );
      const droppedDrivers =
        current.driver_user_ids.length - driver_user_ids.length;
      const droppedPartners =
        current.partner_user_ids.length - partner_user_ids.length;
      if (droppedDrivers === 0 && droppedPartners === 0) return current;
      // Surface the auto-removal so the user doesn't wonder where their
      // selected drivers went after switching shift or date.
      const dropped = droppedDrivers + droppedPartners;
      toast.warning(
        t(
          "unitManagement.crewUnavailable",
          `${dropped} crew member(s) already on another unit for this shift and were removed`,
          { count: dropped },
        ),
      );
      return { ...current, driver_user_ids, partner_user_ids };
    });
  }, [booked, shiftOrDateTouched, t]);
  // Checked on every keystroke, not only on save
  const badFormat = (k: UnitRuleField) =>
    breaksUnitRule(k, form[k], existing?.[k]);
  const isValid =
    !Object.values(missing).some(Boolean) &&
    !(Object.keys(UNIT_FIELD_RULES) as UnitRuleField[]).some(badFormat) &&
    !partnerNeedsDriver &&
    !shiftDateMissing &&
    !shiftDateInPast;
  const required = t("common.required", "Required");
  const err = (k: keyof Form) =>
    (submitted || touched[k]) &&
    k in missing &&
    missing[k as keyof typeof missing]
      ? required
      : serverErrors[k]?.[0] || undefined;
  const ruleErr = (k: UnitRuleField) =>
    badFormat(k)
      ? t(UNIT_FIELD_RULES[k].key, UNIT_FIELD_RULES[k].message)
      : err(k);

  const goBack = () => navigate("/unit-management/units");

  const buildPayload = (): ResourceInput => {
    const locNames = nameIndex(locationsTree);
    const clsNames = nameIndex(classificationsTree);
    return {
      name: form.name.trim(),
      thing_id: existing?.thing_id ?? null,
      resource_type_id: form.resource_type_id,
      service_point_id: form.service_point_id || null,
      unique_id: blankToNull(form.unique_id),
      chassis_number: blankToNull(form.chassis_number),
      plate_number: blankToNull(form.plate_number),
      alternate_name: blankToNull(form.alternate_name),
      radio_id: blankToNull(form.radio_id),
      call_code: blankToNull(form.call_code),
      location_id: form.location_id || null,
      location_name: locNames.get(form.location_id) ?? null,
      classification_ids: form.classification_ids,
      classification: form.classification_ids
        .map((cid) => clsNames.get(cid))
        .filter((n): n is string => !!n),
      gprs: blankToNull(form.gprs),
      sms: blankToNull(form.sms),
      sms_vip: blankToNull(form.sms_vip),
      sim: blankToNull(form.sim),
      // Backend quirk: the validator reads the singular keys
      // (`driver_user_id`, `partner_user_id`), but the OpenAPI spec and the
      // example curl from the backend dev use the plural form. Send both,
      // each carrying the array, so writes succeed whichever the server
      // honours today.
      driver_user_id: form.driver_user_ids,
      partner_user_id: form.partner_user_ids,
      driver_user_ids: form.driver_user_ids,
      partner_user_ids: form.partner_user_ids,
      // Backend rejects `shift_id` set when `driver_user_id` is empty
      // ("driver_user_id required when shift_id is set"). Null out `shift_id`
      // in the payload so the resource PUT goes through; `form.shift_id`
      // stays set in local state so `syncAssignment` can still identify the
      // (resource, shift, day) scope and delete any open duty rows.
      shift_id:
        form.driver_user_ids.length === 0 ? null : form.shift_id || null,
      active_till_date:
        form.is_active && form.active_till_date
          ? format(form.active_till_date, "yyyy-MM-dd")
          : null,
      status: form.status,
      description: blankToNull(form.description),
      is_active: form.is_active,
    };
  };

  const syncAssignment = async (resourceId: string) => {
    const drivers = form.driver_user_ids;
    const shift = shifts.find((row) => row.id === form.shift_id);

    // Without a (shift, day) scope we can't safely touch anything — the
    // earlier "clearing shift must not wipe an unrelated duty" guarantee.
    // Note: `drivers.length === 0` is INTENTIONALLY not an early-exit so
    // that "cleared all drivers + kept shift/date" still deletes the open
    // duty rows for this (resource, shift, day).
    if (!form.shift_id || !form.shift_date || !shift) return;

    // Warn once if there are more partners than drivers — extras get dropped.
    if (form.partner_user_ids.length > drivers.length) {
      toast.warning(
        t(
          "unitManagement.partnersTrimmed",
          "Some partners weren't paired because there are fewer drivers",
        ),
      );
    }

    const window = dutyBounds(
      form.shift_date,
      shift.start_time,
      shift.end_time,
    );
    // Desired rows: one per driver, pairing driver[i] with partner[i].
    // Empty `drivers` is fine — the reconciler below will just delete every
    // existing row in the matching (resource, shift, day) scope.
    const desired = drivers.map((driverId, i) => ({
      driver_user_id: driverId,
      partner_user_id: form.partner_user_ids[i] ?? null,
    }));

    // `user_id` can come back as a single id or an array of ids depending on
    // backend quirks; normalise to a single id for matching.
    const firstUserId = (
      v: string | string[] | null | undefined,
    ): string | null =>
      Array.isArray(v) ? (v[0] ?? null) : typeof v === "string" ? v : null;

    const rows = await shiftAssignmentApi.list();
    const existing = assignmentsForSave(
      rows,
      resourceId,
      form.shift_id,
      form.shift_date,
    );

    // When the user SWITCHES the unit to a different shift, the previous
    // shift's open rows on the same day fall outside `assignmentsForSave`
    // (which filters by the new shift_id). Without clearing them, the next
    // POST collides with the backend's "one active duty per driver per day"
    // rule and surfaces as a spurious partial-save error. Delete the stale
    // other-shift rows up front; the unit can only be on one shift per day.
    const staleOtherShift = rows.filter(
      (row) =>
        row.resource_id === resourceId &&
        isOpenStatus(row) &&
        row.shift_id !== form.shift_id &&
        !!row.start_at &&
        sameLocalDay(row.start_at, form.shift_date!),
    );

    // Nothing to do: no desired rows, no existing rows, no stale rows.
    if (
      desired.length === 0 &&
      existing.length === 0 &&
      staleOtherShift.length === 0
    ) {
      return;
    }

    // Match existing rows to desired entries by driver id. Any existing row
    // whose driver is still desired gets UPDATED (so the partner/time window
    // can be refreshed). Any existing row whose driver is no longer desired
    // gets DELETED. Any desired driver with no existing row is CREATED.
    const existingByDriver = new Map<string, ShiftAssignment>();
    for (const row of existing) {
      const did = firstUserId(row.user_id);
      if (did && !existingByDriver.has(did)) existingByDriver.set(did, row);
    }

    const bodyFor = (d: (typeof desired)[number]) => ({
      resource_id: resourceId,
      user_id: d.driver_user_id,
      partner_user_id: d.partner_user_id,
      shift_id: form.shift_id,
      start_at: window.start_at,
      end_at: window.end_at,
      status: "active" as const,
    });

    // Phase 1: clear the stale previous-shift rows BEFORE creating the new
    // ones. Running these concurrently with POST would race against the
    // "one active duty per driver per day" rule and 409 the POST.
    // A 404 means the row is already gone (race with another writer) — treat
    // as success. Any other failure propagates so the caller can compensate.
    //
    // Remember the body of each row we delete so we can RECREATE them if
    // Phase 2 fails. Without this, a failed Phase 2 POST would leave the
    // unit with no duty at all (Phase 1 already removed ShiftA).
    const deletedStaleSnapshots: ShiftAssignmentInput[] = [];
    if (staleOtherShift.length > 0) {
      await Promise.all(
        staleOtherShift.map(async (row) => {
          try {
            await shiftAssignmentApi.remove(row.id);
            deletedStaleSnapshots.push({
              resource_id: row.resource_id,
              user_id: (firstUserId(row.user_id) as string) ?? "",
              partner_user_id:
                (firstUserId(row.partner_user_id) as string | null) ?? null,
              shift_id: row.shift_id ?? null,
              start_at: row.start_at ?? null,
              end_at: row.end_at ?? null,
              status: row.status,
            });
          } catch (e) {
            const status = (e as { response?: { status?: number } })?.response
              ?.status;
            if (status !== 404) throw e;
          }
        }),
      );
    }

    // Phase 2: reconcile the (resource, new-shift, day) scope.
    const ops: Promise<unknown>[] = [];
    const desiredDrivers = new Set(desired.map((d) => d.driver_user_id));

    // Updates + creates
    for (const d of desired) {
      const match = existingByDriver.get(d.driver_user_id);
      if (match) ops.push(shiftAssignmentApi.update(match.id, bodyFor(d)));
      else ops.push(shiftAssignmentApi.create(bodyFor(d)));
    }
    // Deletes for drivers removed from the form (same-shift rows)
    for (const row of existing) {
      const did = firstUserId(row.user_id);
      if (did && !desiredDrivers.has(did)) {
        ops.push(shiftAssignmentApi.remove(row.id));
      }
    }

    try {
      await Promise.all(ops);
    } catch (phase2Error) {
      // Phase 2 failed, but Phase 1 may have already deleted the original
      // shift's duties. Best-effort recreate them so the user's unit doesn't
      // end up with no assignment at all. If any recreate itself fails
      // (409 because another process raced, 400 for schema drift, etc.) we
      // swallow it and let the caller surface the top-level failure — the
      // alternative is losing the top-level context entirely.
      for (const snap of deletedStaleSnapshots) {
        try {
          await shiftAssignmentApi.create(snap);
        } catch {
          // best-effort — keep going so we don't mask the original error
        }
      }
      throw phase2Error;
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      // Snapshot the pre-save shift/crew so we can compensate if the
      // follow-up assignment sync fails after the resource PUT has landed.
      // Only meaningful on edit — on create there's nothing to revert to.
      const preSave = existing
        ? {
            shift_id: existing.shift_id ?? null,
            driver_user_ids: toIdArray(
              existing.driver_user_ids,
              existing.driver_user_id,
            ),
            partner_user_ids: toIdArray(
              existing.partner_user_ids,
              existing.partner_user_id,
            ),
          }
        : null;

      const saved = isEdit
        ? await resourceApi.update(id!, buildPayload())
        : await resourceApi.create(buildPayload());
      try {
        await syncAssignment(saved.id);
      } catch (assignmentError) {
        // Resource was persisted but the follow-up assignment write failed.
        // On EDIT: best-effort compensating PUT to restore the pre-save
        // shift and crew so the unit doesn't drift into an inconsistent
        // state (frontend shows new ShiftB, assignment rows still ShiftA).
        // Other edited fields (name, plate, etc.) are kept — user only
        // loses the change that couldn't be fully committed.
        let revertFailed = false;
        if (isEdit && preSave) {
          try {
            const revertPayload = {
              ...buildPayload(),
              shift_id: preSave.shift_id,
              driver_user_id: preSave.driver_user_ids,
              partner_user_id: preSave.partner_user_ids,
              driver_user_ids: preSave.driver_user_ids,
              partner_user_ids: preSave.partner_user_ids,
            };
            await resourceApi.update(saved.id, revertPayload);
          } catch {
            revertFailed = true;
          }
        }
        // Return a tagged error so onError can keep the user on the page and
        // redirect to the edit URL — otherwise a retry would re-POST /resources
        // and duplicate the unit.
        throw Object.assign(
          new Error(
            revertFailed ? "assignment_failed_dirty" : "assignment_failed",
          ),
          {
            cause: assignmentError,
            savedId: saved.id,
          },
        );
      }
      return saved;
    },
    onSuccess: () => {
      toast.success(t("common.success", "Saved successfully"));
      queryClient.invalidateQueries({ queryKey: ["dispatcher"] });
      goBack();
    },
    onError: (e: unknown) => {
      const partial = e as { message?: string; savedId?: string };

      // Partial failure where the shift was successfully reverted on the
      // resource: the user's unit now matches the pre-save state for shift
      // and crew, so we tell them the save didn't go through.
      if (partial?.message === "assignment_failed" && partial.savedId) {
        queryClient.invalidateQueries({ queryKey: ["dispatcher"] });
        const { message } = parseApiError(partial);
        toast.error(
          message ||
            t(
              "unitManagement.assignmentSyncFailed",
              "Could not update the shift assignment. The unit's shift was kept as-is. Please try again.",
            ),
        );
        if (!isEdit) {
          navigate(`/unit-management/units/${partial.savedId}/edit`, {
            replace: true,
          });
        }
        return;
      }

      // Worse case: the sync failed AND we couldn't revert the resource.
      // Resource and assignment are now out of sync. Tell the user clearly
      // and force a reload so they see the actual backend state.
      if (partial?.message === "assignment_failed_dirty" && partial.savedId) {
        queryClient.invalidateQueries({ queryKey: ["dispatcher"] });
        toast.error(
          t(
            "unitManagement.assignmentSyncDirty",
            "The unit is in an inconsistent state. Please refresh and check the shift assignment manually.",
          ),
        );
        if (!isEdit) {
          navigate(`/unit-management/units/${partial.savedId}/edit`, {
            replace: true,
          });
        }
        return;
      }
      const { status, message, fields } = parseApiError(e);
      if (status === 409) {
        // Duplicate: toast only, no inline field error.
        setServerErrors({});
        toast.error(
          message ||
            t("unitManagement.unitCodeExists", "This Unique ID already exists"),
        );
      } else {
        setServerErrors(fields);
        toast.error(
          message ||
            t("unitManagement.saveFailedUnit", "Could not save the unit"),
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
          title={t("unitManagement.backToUnits", "Back to units")}
          className="p-2 rounded-lg text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors"
        >
          <ArrowLeft className="w-5 h-5 rtl:-scale-x-100" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">
            {isEdit
              ? t("unitManagement.editUnit", "Edit Unit")
              : t("unitManagement.addUnit", "Add Unit")}
          </h1>
          {existing?.unique_id && (
            <p className="text-sm text-[hsl(var(--muted-foreground))]">
              {existing.unique_id}
            </p>
          )}
        </div>
      </div>

      <Section
        icon={Truck}
        title={t("unitManagement.sectionGeneral", "General Information")}
      >
        <Input
          label={t("unitManagement.unitName", "Unit Name")}
          required
          value={form.name}
          onChange={text("name")}
          onBlur={blur("name")}
          error={ruleErr("name")}
        />
        <Input
          label={t("unitManagement.alternateName", "Alternate Name")}
          dir="auto"
          value={form.alternate_name}
          onChange={text("alternate_name")}
          error={err("alternate_name")}
        />
        <Input
          label={t("unitManagement.uniqueId", "Unique ID")}
          required
          inputMode="numeric"
          value={form.unique_id}
          onChange={digitsText("unique_id")}
          onBlur={blur("unique_id")}
          error={err("unique_id")}
        />
        <Input
          label={t("unitManagement.chassisNumber", "Chassis Number")}
          required
          maxLength={7}
          placeholder="CHA-123"
          value={form.chassis_number}
          onChange={upperText("chassis_number")}
          onBlur={blur("chassis_number")}
          error={ruleErr("chassis_number")}
        />
        <Input
          label={t("unitManagement.plateNumber", "Plate Number")}
          required
          maxLength={8}
          placeholder="ABC-1234"
          value={form.plate_number}
          onChange={upperText("plate_number")}
          onBlur={blur("plate_number")}
          error={ruleErr("plate_number")}
        />
        <Select
          label={t("unitManagement.unitType", "Unit Type")}
          required
          value={form.resource_type_id}
          onChange={text("resource_type_id")}
          onBlur={blur("resource_type_id")}
          placeholder={t("unitManagement.selectUnitType", "Select unit type")}
          options={unitTypes
            .filter(
              (x) => x.is_active !== false || x.id === form.resource_type_id,
            )
            .map((x) => ({ value: x.id, label: x.name }))}
          error={err("resource_type_id")}
        />
        <Select
          label={t("unitManagement.fireStation", "Fire Station")}
          value={form.service_point_id}
          onChange={text("service_point_id")}
          placeholder={t(
            "unitManagement.selectFireStation",
            "Select fire station",
          )}
          options={stations.map((x) => ({ value: x.id, label: x.name }))}
        />
        <Input
          label={t("unitManagement.radioId", "Radio ID")}
          value={form.radio_id}
          onChange={text("radio_id")}
          error={err("radio_id")}
        />
        <Input
          label={t("unitManagement.callCode", "Call Code")}
          value={form.call_code}
          onChange={text("call_code")}
          error={err("call_code")}
        />
        <Select
          label={t("unitManagement.unitStatus", "Unit Status")}
          value={form.status}
          onChange={(e) => set("status")(e.target.value as ResourceStatus)}
          options={RESOURCE_STATUSES.map((s) => ({
            value: s,
            label: t(`unitManagement.resStatus.${s}`, s),
          }))}
        />
        <Select
          label={t("unitManagement.status", "Status")}
          value={String(form.is_active)}
          onChange={(e) => set("is_active")(e.target.value === "true")}
          options={[
            { value: "true", label: t("unitManagement.active", "Active") },
            { value: "false", label: t("unitManagement.inactive", "Inactive") },
          ]}
        />
        <div>
          <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
            {t("unitManagement.activeTillDate", "Active Till Date")}
          </label>
          <DatePicker
            value={form.active_till_date}
            onChange={(d) => set("active_till_date")(d)}
            disabled={!form.is_active}
            disabledDate={{ before: startOfToday() }}
            placeholder={t("unitManagement.activeTillDate", "Active Till Date")}
          />
        </div>
        <div className="md:col-span-2 xl:col-span-3">
          <Textarea
            label={t("unitManagement.description", "Description")}
            value={form.description}
            onChange={text("description")}
          />
        </div>
      </Section>

      <Section
        icon={MapPin}
        title={t(
          "unitManagement.sectionAssignment",
          "Location & Classification",
        )}
      >
        <div className="md:col-span-2 xl:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <TreeSelect
            label={t("unitManagement.location", "Location")}
            required
            data={locationsTree as unknown as TreeSelectNode[]}
            value={form.location_id}
            onChange={(v) => set("location_id")(v)}
            placeholder={t("unitManagement.selectLocation", "Select location")}
            error={err("location_id")}
          />
          <div>
            <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1.5">
              {t("unitManagement.classification", "Classification")}
              <span className="text-red-500 ms-1">*</span>
            </label>
            <MultiTreeSelect
              data={classificationsTree}
              selectedIds={form.classification_ids}
              onSelectionChange={(ids) => set("classification_ids")(ids)}
              placeholder={t(
                "unitManagement.selectClassification",
                "Select classification",
              )}
              colorScheme="warning"
            />
            {err("classification_ids") && (
              <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                {err("classification_ids")}
              </p>
            )}
          </div>
        </div>
      </Section>

      <Section
        icon={UserRound}
        title={t("unitManagement.tabDriver", "Unit Driver Details")}
      >
        <div>
          <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
            {t("unitManagement.shiftDate", "Shift date")}
            <span className="text-red-500 ms-1">*</span>
          </label>
          <DatePicker
            value={form.shift_date}
            onChange={(day) => set("shift_date")(day)}
            placeholder={t("unitManagement.selectShiftDate", "Select date")}
            // A duty can't start in the past. Blocks the calendar so there is
            // no way to save an assignment for a day that is already over.
            disabledDate={{ before: startOfToday() }}
          />
          {submitted && shiftDateMissing && (
            <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
              {required}
            </p>
          )}
          {shiftDateInPast && (
            <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
              {t(
                "unitManagement.shiftDatePast",
                "Shift date cannot be in the past",
              )}
            </p>
          )}
        </div>
        <Select
          label={t("unitManagement.shift", "Shift")}
          value={form.shift_id}
          onChange={text("shift_id")}
          placeholder={t("unitManagement.selectShift", "Select shift")}
          options={shifts
            .filter((shift) => shift.is_active || shift.id === form.shift_id)
            .map((shift) => ({
              value: shift.id,
              label: shift.start_time
                ? `${shift.name} (${clockLabel(shift.start_time)}–${clockLabel(shift.end_time)})`
                : shift.name,
            }))}
          error={err("shift_id")}
        />
        <MultiSelect
          label={t("unitManagement.driver", "Driver")}
          value={form.driver_user_ids}
          onChange={(ids) => set("driver_user_ids")(ids)}
          placeholder={t("unitManagement.selectDrivers", "Select drivers")}
          searchable
          options={userOptions
            .filter((option) => !form.partner_user_ids.includes(option.value))
            .map((option) => ({
              ...option,
              disabled: booked.has(option.value),
              description: booked.has(option.value)
                ? t(
                    "unitManagement.crewBooked",
                    "Already on another duty this day",
                  )
                : undefined,
            }))}
          error={err("driver_user_ids")}
        />
        <MultiSelect
          label={t("unitManagement.partner", "Partner")}
          value={form.partner_user_ids}
          onChange={(ids) => set("partner_user_ids")(ids)}
          placeholder={t("unitManagement.selectPartners", "Select partners")}
          searchable
          options={userOptions
            .filter((option) => !form.driver_user_ids.includes(option.value))
            .map((option) => ({
              ...option,
              disabled: booked.has(option.value),
              description: booked.has(option.value)
                ? t(
                    "unitManagement.crewBooked",
                    "Already on another duty this day",
                  )
                : undefined,
            }))}
          error={
            submitted && partnerNeedsDriver
              ? t("unitManagement.driverRequired", "Select a driver first")
              : err("partner_user_ids")
          }
        />
      </Section>

      <Section
        icon={Radio}
        title={t("unitManagement.sectionDevice", "Device & Communication")}
        subtitle={t(
          "unitManagement.sectionDeviceHint",
          "GPRS, SMS, SMS VIP and SIM",
        )}
        grouped
      >
        <SubGroup
          icon={Radio}
          accent="#2563eb"
          title={t("unitManagement.tabGprs", "GPRS")}
        >
          <Input
            label={t("unitManagement.tabGprs", "GPRS")}
            value={form.gprs}
            onChange={text("gprs")}
            error={err("gprs")}
          />
        </SubGroup>
        <SubGroup
          icon={MessageSquare}
          accent="#16a34a"
          title={t("unitManagement.tabSms", "SMS")}
        >
          <Input
            label={t("unitManagement.tabSms", "SMS")}
            value={form.sms}
            onChange={text("sms")}
            error={err("sms")}
          />
        </SubGroup>
        <SubGroup
          icon={MessagesSquare}
          accent="#d97706"
          title={t("unitManagement.tabSmsVip", "SMS VIP")}
        >
          <Input
            label={t("unitManagement.tabSmsVip", "SMS VIP")}
            value={form.sms_vip}
            onChange={text("sms_vip")}
            error={err("sms_vip")}
          />
        </SubGroup>
        <SubGroup
          icon={CreditCard}
          accent="#7c3aed"
          title={t("unitManagement.tabSim", "SIM")}
        >
          <Input
            label={t("unitManagement.tabSim", "SIM")}
            value={form.sim}
            onChange={text("sim")}
            error={err("sim")}
          />
        </SubGroup>
      </Section>

      <div className="flex justify-end gap-3 pb-6">
        <Button variant="outline" onClick={goBack}>
          {t("common.cancel", "Cancel")}
        </Button>
        <Button onClick={onSave} isLoading={saveMutation.isPending}>
          {t("common.save", "Save")}
        </Button>
      </div>
    </div>
  );
};

export const UnitFormPage: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { data: existing, isLoading } = useQuery({
    queryKey: ["dispatcher", "units", "detail", id],
    queryFn: () => resourceApi.get(id!),
    enabled: !!id,
  });

  if (id && isLoading) {
    return (
      <div className="p-12 text-center text-[hsl(var(--muted-foreground))]">
        {t("common.loading", "Loading...")}
      </div>
    );
  }

  return <UnitFormInner key={id ?? "new"} id={id} existing={existing} />;
};
