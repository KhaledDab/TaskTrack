import { localDateAfter, toLocalInput } from '@/lib/time';
import type { Area, Task } from '@/types/api';

/** A local calendar month; `month` is 1–12. */
export type Month = { year: number; month: number };

/** One cell of the month grid. `key` is the local date, YYYY-MM-DD. */
export type CalendarDay = { key: string; day: number; inMonth: boolean };

/** Weekday headers; weeks start on Sunday (the Israeli week). */
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parseKey = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

/** Today's local date (YYYY-MM-DD) in the user's timezone. */
export function todayKey(now: Date): string {
  return localDateAfter(now, 0);
}

/** The month a local date (YYYY-MM-DD) falls in. */
export function monthOf(key: string): Month {
  const [year, month] = key.split('-').map(Number);
  return { year, month };
}

/** The month `delta` months before (negative) or after (positive) `m`. */
export function shiftMonth(m: Month, delta: number): Month {
  const d = new Date(Date.UTC(m.year, m.month - 1 + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

/**
 * The month as whole weeks (Sunday to Saturday), padded with days from the previous and next
 * months so every row has 7 days. 4–6 rows depending on the month.
 */
export function monthGrid(m: Month): CalendarDay[][] {
  const first = new Date(Date.UTC(m.year, m.month - 1, 1));
  const daysInMonth = new Date(Date.UTC(m.year, m.month, 0)).getUTCDate();
  const leading = first.getUTCDay();
  const rows = Math.ceil((leading + daysInMonth) / 7);

  const weeks: CalendarDay[][] = [];
  for (let w = 0; w < rows; w++) {
    const week: CalendarDay[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(Date.UTC(m.year, m.month - 1, 1 - leading + w * 7 + i));
      week.push({ key: keyOf(d), day: d.getUTCDate(), inMonth: d.getUTCMonth() === m.month - 1 });
    }
    weeks.push(week);
  }
  return weeks;
}

/**
 * Tasks with a deadline, grouped by the local date of that deadline (Asia/Jerusalem), each day
 * sorted by deadline time. Tasks without a deadline are left out.
 */
export function tasksByDay(tasks: Task[]): Map<string, Task[]> {
  const byDay = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.due_at) continue;
    const key = toLocalInput(task.due_at).date;
    const list = byDay.get(key);
    if (list) list.push(task);
    else byDay.set(key, [task]);
  }
  for (const list of byDay.values()) {
    list.sort((a, b) => Date.parse(a.due_at!) - Date.parse(b.due_at!));
  }
  return byDay;
}

/** What a day cell shows: area dots for open tasks, overdue, or a done mark. */
export type DayMarker = {
  areas: Area[]; // distinct areas of the open tasks, at most MAX_DOTS, in deadline order
  open: number;
  overdue: number; // open tasks whose deadline has passed
  done: number;
};

export const MAX_DOTS = 3;

export function dayMarker(tasks: Task[], now: Date): DayMarker {
  const areas: Area[] = [];
  let open = 0;
  let overdue = 0;
  for (const task of tasks) {
    if (task.status === 'done') continue;
    open += 1;
    if (task.due_at && Date.parse(task.due_at) < now.getTime()) overdue += 1;
    if (!areas.includes(task.area) && areas.length < MAX_DOTS) areas.push(task.area);
  }
  return { areas, open, overdue, done: tasks.length - open };
}

/** Screen-reader label for a day cell: "Friday 11 December, 2 open, 1 overdue". */
export function dayAccessibilityLabel(key: string, marker: DayMarker): string {
  const parts = [dayLabel(key)];
  if (marker.open) parts.push(`${marker.open} open`);
  if (marker.overdue) parts.push(`${marker.overdue} overdue`);
  if (marker.done) parts.push(`${marker.done} done`);
  if (parts.length === 1) parts.push('no tasks');
  return parts.join(', ');
}

const monthFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const dayFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** "December 2026". */
export function monthLabel(m: Month): string {
  return monthFormatter.format(new Date(Date.UTC(m.year, m.month - 1, 1)));
}

/** "Friday 11 December" for a local date (YYYY-MM-DD). */
export function dayLabel(key: string): string {
  return dayFormatter.format(parseKey(key)).replace(',', '');
}
