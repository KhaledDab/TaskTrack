import { formatDuration } from '@/lib/duration';
import { addDays, formatDay, formatTime, fromLocalInput, toLocalInput } from '@/lib/time';
import type { Shift, ShiftCreate } from '@/types/api';

type Timed = Pick<Shift, 'starts_at' | 'ends_at'>;

export function shiftMinutes(shift: Timed): number {
  return Math.round((Date.parse(shift.ends_at) - Date.parse(shift.starts_at)) / 60000);
}

/** "08:00–16:00", or "22:00–06:00 +1" when the shift ends on a later local day. */
export function formatShiftTimes(shift: Timed): string {
  const range = `${formatTime(shift.starts_at)}–${formatTime(shift.ends_at)}`;
  const crossesMidnight = toLocalInput(shift.starts_at).date !== toLocalInput(shift.ends_at).date;
  return crossesMidnight ? `${range} +1` : range;
}

export type ShiftDay = { date: string; label: string; shifts: Shift[] };

/** Shifts grouped by the local day they start, in time order. */
export function groupShiftsByDay(shifts: Shift[], now: Date): ShiftDay[] {
  const sorted = [...shifts].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const days: ShiftDay[] = [];
  for (const shift of sorted) {
    const date = toLocalInput(shift.starts_at).date;
    const last = days[days.length - 1];
    if (last?.date === date) last.shifts.push(shift);
    else days.push({ date, label: formatDay(shift.starts_at, now), shifts: [shift] });
  }
  return days;
}

/** "3 shifts · 24h in the next 7 days", or null when there are none. */
export function weekSummary(shifts: Shift[], now: Date): string | null {
  const weekEnd = now.getTime() + 7 * 24 * 60 * 60 * 1000;
  const week = shifts.filter((s) => Date.parse(s.starts_at) < weekEnd && Date.parse(s.ends_at) > now.getTime());
  if (week.length === 0) return null;
  const minutes = week.reduce((sum, s) => sum + shiftMinutes(s), 0);
  return `${week.length} ${week.length === 1 ? 'shift' : 'shifts'} · ${formatDuration(minutes)} in the next 7 days`;
}

/** Edit-form state; local (Asia/Jerusalem) wall-clock strings. */
export type ShiftForm = { date: string; start: string; end: string; note: string };

export function shiftToForm(shift: Shift): ShiftForm {
  const start = toLocalInput(shift.starts_at);
  return { date: start.date, start: start.time, end: formatTime(shift.ends_at), note: shift.note ?? '' };
}

/** A blank form for a new shift on the given local date. */
export function emptyShiftForm(date: string): ShiftForm {
  return { date, start: '', end: '', note: '' };
}

export type ShiftFormResult = { ok: true; data: ShiftCreate } | { ok: false; error: string };

/** An end time at or before the start means the shift ends the next day (22:00–06:00). */
export function formToShift(form: ShiftForm): ShiftFormResult {
  if (!form.start.trim() || !form.end.trim()) return { ok: false, error: 'Add a start and an end time' };
  const startsAt = fromLocalInput(form.date, form.start);
  const sameDayEnd = fromLocalInput(form.date, form.end);
  if (!startsAt || !sameDayEnd) return { ok: false, error: 'Use date YYYY-MM-DD and times HH:MM' };
  const endsAt = sameDayEnd > startsAt ? sameDayEnd : fromLocalInput(addDays(form.date, 1), form.end)!;
  return { ok: true, data: { starts_at: startsAt, ends_at: endsAt, note: form.note.trim() || null } };
}
