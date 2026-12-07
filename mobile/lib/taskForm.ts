import { fromLocalInput, toLocalInput } from '@/lib/time';
import type { Area, Priority, Task, TaskUpdate } from '@/types/api';

/** Edit-form state. Deadline fields are local (Asia/Jerusalem) wall-clock strings. */
export type TaskForm = {
  title: string;
  notes: string;
  area: Area;
  priority: Priority;
  projectId: number | null;
  dueDate: string; // YYYY-MM-DD or ''
  dueTime: string; // HH:MM or '' (end of day)
};

export function taskToForm(task: Task): TaskForm {
  const local = task.due_at ? toLocalInput(task.due_at) : null;
  return {
    title: task.title,
    notes: task.notes ?? '',
    area: task.area,
    priority: task.priority,
    projectId: task.project_id,
    dueDate: local?.date ?? '',
    dueTime: local && local.time !== '23:59' ? local.time : '',
  };
}

export type FormResult = { ok: true; update: TaskUpdate } | { ok: false; error: string };

export function formToUpdate(form: TaskForm): FormResult {
  const title = form.title.trim();
  if (!title) return { ok: false, error: 'Title is required' };

  let dueAt: string | null = null;
  if (form.dueDate.trim()) {
    dueAt = fromLocalInput(form.dueDate, form.dueTime);
    if (!dueAt) return { ok: false, error: 'Use date YYYY-MM-DD and time HH:MM' };
  } else if (form.dueTime.trim()) {
    return { ok: false, error: 'Add a date for the time' };
  }

  return {
    ok: true,
    update: {
      title,
      notes: form.notes.trim() || null,
      area: form.area,
      priority: form.priority,
      project_id: form.projectId,
      due_at: dueAt,
    },
  };
}
