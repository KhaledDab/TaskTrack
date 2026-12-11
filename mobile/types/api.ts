// Mirrors backend/app/schemas. Keep in sync.

export const AREAS = ['study', 'work', 'tutoring', 'projects', 'personal'] as const;
export type Area = (typeof AREAS)[number];

export const PRIORITIES = ['low', 'medium', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

export type TaskStatus = 'todo' | 'done';

/** Datetimes are ISO 8601 strings in UTC. */
export type Task = {
  id: number;
  title: string;
  notes: string | null;
  area: Area;
  priority: Priority;
  status: TaskStatus;
  due_at: string | null;
  /** How long the task should take (1-1440). */
  estimated_minutes: number;
  project_id: number | null;
  created_at: string;
  completed_at: string | null;
};

export type TaskCreate = {
  title: string;
  notes?: string | null;
  area: Area;
  priority?: Priority;
  due_at?: string | null;
  estimated_minutes?: number;
  project_id?: number | null;
};

export type TaskUpdate = Partial<TaskCreate> & { status?: TaskStatus };

/** An unsaved task parsed from free text by POST /tasks/parse. */
export type TaskDraft = {
  title: string;
  area: Area;
  priority: Priority;
  due_at: string | null;
  estimated_minutes: number;
  project_id: number | null;
};

export type Project = {
  id: number;
  name: string;
  area: Area;
  archived: boolean;
  created_at: string;
  open_task_count: number;
};

export type ProjectCreate = { name: string; area: Area };
export type ProjectUpdate = Partial<ProjectCreate> & { archived?: boolean };

/** A block of paid work. Times are ISO 8601 UTC; a shift may run past midnight. */
export type Shift = {
  id: number;
  starts_at: string;
  ends_at: string;
  note: string | null;
  created_at: string;
};

export type ShiftCreate = { starts_at: string; ends_at: string; note?: string | null };
export type ShiftUpdate = Partial<ShiftCreate>;

/** An unsaved shift parsed from free text by POST /shifts/parse. */
export type ShiftDraft = { starts_at: string; ends_at: string; note: string | null };

export type TaskFilters = { status?: TaskStatus; area?: Area; project_id?: number };
