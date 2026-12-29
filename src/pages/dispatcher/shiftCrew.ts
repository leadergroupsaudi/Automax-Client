import type { Resource, ShiftAssignment } from "../../api/dispatcher";

/** True when an assignment instant falls on the calendar day the form has selected. */
export const sameLocalDay = (iso: string, day: Date): boolean => {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return false;
  return (
    when.getFullYear() === day.getFullYear() &&
    when.getMonth() === day.getMonth() &&
    when.getDate() === day.getDate()
  );
};

const clock = (value: string): [number, number] => {
  const [hour, minute] = value.slice(0, 5).split(":");
  return [Number(hour) || 0, Number(minute) || 0];
};

/** One calendar day of a shift. A shift that passes midnight ends the next morning. */
export const dutyBounds = (
  day: Date,
  startTime: string,
  endTime: string,
): { start_at: string; end_at: string } => {
  const [startHour, startMinute] = clock(startTime);
  const [endHour, endMinute] = clock(endTime);
  const start = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    startHour,
    startMinute,
    0,
    0,
  );
  const end = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    endHour,
    endMinute,
    0,
    0,
  );
  if (end <= start) end.setDate(end.getDate() + 1);
  return { start_at: start.toISOString(), end_at: end.toISOString() };
};

const isOpen = (row: ShiftAssignment) =>
  row.status === "active" || row.status === "scheduled";

/**
 * People already on an active duty on this date, on any other unit.
 * Scope is PER DAY, not per shift — the backend enforces "one active duty
 * per user per day", so a driver on the Morning shift elsewhere today
 * cannot also be scheduled on the Night shift today. Picking them would
 * eventually 409 the assignment POST and surface a misleading
 * "shift assignment could not be updated" error.
 *
 * Booked status is derived from the DUTY rows themselves (user_id /
 * partner_user_id), NOT from the resource's current `driver_user_ids` /
 * `partner_user_ids`. The resource crew is "who is on the unit right now",
 * which can drift after a duty was created — a driver added to the unit
 * yesterday must not be flagged as booked for an older duty they were never
 * actually on.
 *
 * `shiftId` is kept in the signature so callers don't have to change, but
 * the day scope is wider than any single shift. `resources` is kept for
 * API compatibility but intentionally unused.
 */
export const bookedCrew = (
  _resources: Resource[],
  assignments: ShiftAssignment[],
  shiftId: string,
  day: Date | undefined,
  exceptResourceId?: string,
): Set<string> => {
  const booked = new Set<string>();
  if (!shiftId || !day) return booked;
  // Duty `user_id` / `partner_user_id` may come back as either a single id or
  // an array of ids depending on backend quirks; flatten before adding.
  const asList = (v: string | string[] | null | undefined): string[] =>
    Array.isArray(v) ? v : v ? [v] : [];
  for (const duty of assignments) {
    if (!isOpen(duty)) continue;
    if (exceptResourceId && duty.resource_id === exceptResourceId) continue;
    if (!duty.start_at || !sameLocalDay(duty.start_at, day)) continue;
    for (const id of asList(duty.user_id)) booked.add(id);
    for (const id of asList(duty.partner_user_id)) booked.add(id);
  }
  return booked;
};
