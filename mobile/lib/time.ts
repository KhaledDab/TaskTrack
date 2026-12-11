// All times are stored in UTC and shown in the user's timezone.
export const USER_TIMEZONE = 'Asia/Jerusalem';

type LocalParts = { year: number; month: number; day: number; hour: number; minute: number };

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: USER_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function localParts(date: Date): LocalParts {
  const get = (type: string) =>
    Number(partsFormatter.formatToParts(date).find((p) => p.type === type)?.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
  };
}

/** Minutes the user's timezone is ahead of UTC at this instant (120 or 180 for Jerusalem). */
function offsetMinutes(date: Date): number {
  const p = localParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return Math.round((asUtc - Math.floor(date.getTime() / 60000) * 60000) / 60000);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date (YYYY-MM-DD) and time (HH:MM) of a UTC ISO string. */
export function toLocalInput(isoUtc: string): { date: string; time: string } {
  const p = localParts(new Date(isoUtc));
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Converts a local date ("YYYY-MM-DD") and optional time ("HH:MM", default 23:59) to a
 * UTC ISO string. Returns null if the input is not a valid date/time.
 */
export function fromLocalInput(date: string, time = ''): string | null {
  const d = DATE_RE.exec(date.trim());
  const t = time.trim() ? TIME_RE.exec(time.trim()) : ['', '23', '59'];
  if (!d || !t) return null;
  const [year, month, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;

  const wallClockAsUtc = Date.UTC(year, month - 1, day, Number(t[1]), Number(t[2]));
  let result = wallClockAsUtc - offsetMinutes(new Date(wallClockAsUtc)) * 60000;
  // Re-check near DST changes, where the offset at the guess can differ from the result's.
  result = wallClockAsUtc - offsetMinutes(new Date(result)) * 60000;
  return new Date(result).toISOString();
}

function dayNumber(date: Date): number {
  const p = localParts(date);
  return Date.UTC(p.year, p.month - 1, p.day) / 86400000;
}

export type DueBucket = 'overdue' | 'today' | 'tomorrow' | 'week' | 'later' | 'none';

/** Which home section a deadline belongs to. "week" is days 2–6 from today. */
export function dueBucket(dueAt: string | null, now: Date): DueBucket {
  if (!dueAt) return 'none';
  const due = new Date(dueAt);
  if (due.getTime() < now.getTime()) return 'overdue';
  const days = dayNumber(due) - dayNumber(now);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return days < 7 ? 'week' : 'later';
}

/** True when both instants fall on the same calendar day in the user's timezone. */
export function isSameLocalDay(a: Date, b: Date): boolean {
  return dayNumber(a) === dayNumber(b);
}

/** Calendar date (YYYY-MM-DD) `days` after a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Local date (YYYY-MM-DD) `days` after the local date of `now`. */
export function localDateAfter(now: Date, days: number): string {
  const p = localParts(now);
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: USER_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const weekdayFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: USER_TIMEZONE,
  weekday: 'short',
});
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: USER_TIMEZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** Day label for an instant: "Today", "Tomorrow", "Yesterday", "Fri" (this week), else "Mon 4 Jan". */
export function formatDay(iso: string, now: Date): string {
  const date = new Date(iso);
  const days = dayNumber(date) - dayNumber(now);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days > 1 && days < 7) return weekdayFormatter.format(date);
  return dateFormatter.format(date);
}

/** Local wall-clock time "HH:MM" of a UTC ISO string. */
export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

/** Short label like "Today 14:00", "Tomorrow", "Fri", "Mon 4 Jan 09:30" in the user's timezone. */
export function formatDue(dueAt: string, now: Date): string {
  const time = formatTime(dueAt);
  const timeSuffix = time === '23:59' ? '' : ` ${time}`;
  return `${formatDay(dueAt, now)}${timeSuffix}`;
}

/**
 * Like formatDue, but "in 45m" / "in 2h" for a timed deadline later today (within 12 hours).
 */
export function formatRelativeDue(dueAt: string, now: Date): string {
  const due = new Date(dueAt);
  const minutes = Math.round((due.getTime() - now.getTime()) / 60000);
  const timed = timeFormatter.format(due) !== '23:59';
  if (timed && minutes > 0 && minutes < 12 * 60 && isSameLocalDay(due, now)) {
    return minutes < 60 ? `in ${minutes}m` : `in ${Math.round(minutes / 60)}h`;
  }
  return formatDue(dueAt, now);
}

/** "Good morning" / "Good afternoon" / "Good evening" by the user's local hour. */
export function greeting(now: Date): string {
  const { hour } = localParts(now);
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const longDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: USER_TIMEZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** "Monday 7 December" in the user's timezone. */
export function formatLongDate(now: Date): string {
  return longDateFormatter.format(now).replace(',', '');
}
