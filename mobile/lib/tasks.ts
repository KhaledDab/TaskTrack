import { dueBucket, isSameLocalDay, type DueBucket } from '@/lib/time';
import { AREAS, type Area, type Task } from '@/types/api';

export type SectionKey = DueBucket | 'done';
export type TaskSection = {
  key: SectionKey;
  title: string;
  data: Task[];
  collapsible: boolean;
};

const SECTION_TITLES: Record<SectionKey, string> = {
  overdue: 'Overdue',
  today: 'Today',
  tomorrow: 'Tomorrow',
  week: 'This week',
  later: 'Later',
  none: 'No deadline',
  done: 'Done today',
};

const ORDER: SectionKey[] = ['overdue', 'today', 'tomorrow', 'week', 'later', 'none', 'done'];
const COLLAPSIBLE = new Set<SectionKey>(['later', 'none', 'done']);
export const COLLAPSED_BY_DEFAULT: SectionKey[] = ['done'];

const doneToday = (task: Task, now: Date) =>
  task.status === 'done' && !!task.completed_at && isSameLocalDay(new Date(task.completed_at), now);

/**
 * Groups tasks into the home sections. Open tasks by deadline; done tasks only if completed
 * today. Keeps the server's order inside each group and drops empty groups.
 */
export function groupTasks(tasks: Task[], now: Date): TaskSection[] {
  const groups = new Map<SectionKey, Task[]>(ORDER.map((key) => [key, []]));
  for (const task of tasks) {
    if (task.status === 'done') {
      if (doneToday(task, now)) groups.get('done')!.push(task);
    } else {
      groups.get(dueBucket(task.due_at, now))!.push(task);
    }
  }
  return ORDER.filter((key) => groups.get(key)!.length > 0).map((key) => ({
    key,
    title: SECTION_TITLES[key],
    data: groups.get(key)!,
    collapsible: COLLAPSIBLE.has(key),
  }));
}

export type DaySummary = {
  today: number; // open, due later today
  overdue: number; // open, deadline passed
  done: number; // completed today
  total: number;
  cleared: boolean; // had something today and nothing is left
};

export function daySummary(tasks: Task[], now: Date): DaySummary {
  let today = 0;
  let overdue = 0;
  let done = 0;
  for (const task of tasks) {
    if (task.status === 'done') {
      if (doneToday(task, now)) done += 1;
      continue;
    }
    const bucket = dueBucket(task.due_at, now);
    if (bucket === 'today') today += 1;
    else if (bucket === 'overdue') overdue += 1;
  }
  const total = today + overdue + done;
  return { today, overdue, done, total, cleared: total > 0 && today + overdue === 0 };
}

/** "4 today · 1 overdue · 2 done"; zero overdue/done parts are left out. */
export function summaryText(s: DaySummary): string {
  if (s.total === 0) return 'Nothing due today';
  if (s.cleared) return `All clear for today · ${s.done} done`;
  return [`${s.today} today`, s.overdue && `${s.overdue} overdue`, s.done && `${s.done} done`]
    .filter(Boolean)
    .join(' · ');
}

export type TaskFilter = { area: Area | null; projectId: number | null };

/** Reads the home filter from URL params, ignoring invalid values. */
export function parseFilter(params: { area?: string | string[]; project?: string | string[] }): TaskFilter {
  const area = typeof params.area === 'string' ? params.area : undefined;
  const project = typeof params.project === 'string' ? Number(params.project) : NaN;
  return {
    area: AREAS.find((a) => a === area) ?? null,
    projectId: Number.isInteger(project) && project > 0 ? project : null,
  };
}

export function filterTasks(tasks: Task[], filter: TaskFilter): Task[] {
  return tasks.filter(
    (t) =>
      (filter.area === null || t.area === filter.area) &&
      (filter.projectId === null || t.project_id === filter.projectId),
  );
}
