import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { request } from '@/api/client';
import { DEFAULT_ESTIMATED_MINUTES } from '@/lib/duration';
import type {
  Project,
  ProjectCreate,
  ProjectUpdate,
  Shift,
  ShiftCreate,
  ShiftDraft,
  ShiftUpdate,
  Task,
  TaskCreate,
  TaskDraft,
  TaskFilters,
  TaskUpdate,
} from '@/types/api';

export const keys = {
  tasks: ['tasks'] as const,
  taskLists: ['tasks', 'list'] as const,
  taskList: (filters: TaskFilters) => ['tasks', 'list', filters] as const,
  task: (id: number) => ['tasks', 'detail', id] as const,
  projects: ['projects'] as const,
  shifts: ['shifts'] as const,
  shiftList: (start: string | undefined) => ['shifts', 'list', start ?? null] as const,
  shift: (id: number) => ['shifts', 'detail', id] as const,
  /** Ids whose delete is waiting for its undo toast to close. Client-only, never fetched. */
  pendingDeletes: (kind: DeleteKind) => ['pendingDeletes', kind] as const,
};

export type DeleteKind = 'tasks' | 'projects' | 'shifts';

const NONE: number[] = [];

/** Ids hidden because their delete is pending; survives refetches, unlike a cache edit. */
export function usePendingDeletes(kind: DeleteKind): number[] {
  return useQuery({
    queryKey: keys.pendingDeletes(kind),
    queryFn: () => NONE,
    initialData: NONE,
    staleTime: Infinity,
    gcTime: Infinity,
  }).data;
}

export function useTasks(filters: TaskFilters = {}) {
  const hidden = usePendingDeletes('tasks');
  return useQuery({
    queryKey: keys.taskList(filters),
    queryFn: () => request<Task[]>('GET', '/tasks', { query: filters }),
    select: useCallback((tasks: Task[]) => (hidden.length ? tasks.filter((t) => !hidden.includes(t.id)) : tasks), [hidden]),
  });
}

export function useTask(id: number) {
  return useQuery({
    queryKey: keys.task(id),
    queryFn: () => request<Task>('GET', `/tasks/${id}`),
  });
}

export function useProjects() {
  const hidden = usePendingDeletes('projects');
  return useQuery({
    queryKey: keys.projects,
    queryFn: () => request<Project[]>('GET', '/projects'),
    select: useCallback(
      (projects: Project[]) => (hidden.length ? projects.filter((p) => !hidden.includes(p.id)) : projects),
      [hidden],
    ),
  });
}

/** Parses free text into a draft. Nothing is saved. */
export function useParseTask() {
  return useMutation({
    mutationFn: (text: string) => request<TaskDraft>('POST', '/tasks/parse', { body: { text } }),
  });
}

/** Task changes also change project open-task counts, so both are refreshed. */
function useInvalidateTasks() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.tasks }),
      queryClient.invalidateQueries({ queryKey: keys.projects }),
    ]);
}

let tempId = -1;

const isUnfiltered = (key: readonly unknown[]) =>
  key[0] === 'tasks' && key[1] === 'list' && Object.keys((key[2] as object) ?? {}).length === 0;

/**
 * Adds the task to unfiltered cached lists at once (a filtered list can't know if it belongs);
 * the server's copy replaces it on refetch. Rows with a temporary negative id are inert.
 */
export function useCreateTask() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (data: TaskCreate) => request<Task>('POST', '/tasks', { body: data }),
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: keys.taskLists });
      const optimistic: Task = {
        id: tempId--,
        title: data.title,
        notes: data.notes ?? null,
        area: data.area,
        priority: data.priority ?? 'medium',
        status: 'todo',
        due_at: data.due_at ?? null,
        estimated_minutes: data.estimated_minutes ?? DEFAULT_ESTIMATED_MINUTES,
        project_id: data.project_id ?? null,
        created_at: new Date().toISOString(),
        completed_at: null,
      };
      queryClient.setQueriesData<Task[]>(
        { queryKey: keys.taskLists, predicate: (q) => isUnfiltered(q.queryKey) },
        (old) => (old ? [...old, optimistic] : old),
      );
    },
    onSettled: invalidate,
  });
}

/** Applies the change to cached tasks at once and rolls back if the server refuses it. */
export function useUpdateTask() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: ({ id, ...data }: TaskUpdate & { id: number }) =>
      request<Task>('PATCH', `/tasks/${id}`, { body: data }),
    onMutate: async ({ id, ...data }) => {
      await queryClient.cancelQueries({ queryKey: keys.tasks });
      const previous =
        queryClient.getQueryData<Task>(keys.task(id)) ??
        queryClient
          .getQueriesData<Task[]>({ queryKey: keys.taskLists })
          .flatMap(([, list]) => list ?? [])
          .find((t) => t.id === id);
      const patch = (task: Task): Task => {
        if (task.id !== id) return task;
        const next = { ...task, ...data };
        if (data.status === 'done' && task.status !== 'done') next.completed_at = new Date().toISOString();
        if (data.status === 'todo') next.completed_at = null;
        return next;
      };
      queryClient.setQueriesData<Task[]>({ queryKey: keys.taskLists }, (old) => old?.map(patch));
      queryClient.setQueryData<Task>(keys.task(id), (old) => (old ? patch(old) : old));
      return { previous };
    },
    // Restore only this task, so concurrent edits to other tasks are kept.
    onError: (_error, { id }, context) => {
      const before = context?.previous;
      if (!before) return;
      queryClient.setQueriesData<Task[]>({ queryKey: keys.taskLists }, (old) =>
        old?.map((t) => (t.id === id ? before : t)),
      );
      queryClient.setQueryData<Task>(keys.task(id), (old) => (old ? before : old));
    },
    onSettled: invalidate,
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (id: number) => request<void>('DELETE', `/tasks/${id}`),
    onSuccess: invalidate,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ProjectCreate) => request<Project>('POST', '/projects', { body: data }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.projects }),
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: ProjectUpdate & { id: number }) =>
      request<Project>('PATCH', `/projects/${id}`, { body: data }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.projects }),
  });
}

export function useDeleteProject() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (id: number) => request<void>('DELETE', `/projects/${id}`),
    onSuccess: invalidate,
  });
}

/** Shifts that end after `start` (ISO UTC), earliest first; all shifts when omitted. */
export function useShifts(start?: string) {
  const hidden = usePendingDeletes('shifts');
  return useQuery({
    queryKey: keys.shiftList(start),
    queryFn: () => request<Shift[]>('GET', '/shifts', { query: start ? { start } : {} }),
    select: useCallback(
      (shifts: Shift[]) => (hidden.length ? shifts.filter((s) => !hidden.includes(s.id)) : shifts),
      [hidden],
    ),
  });
}

export function useShift(id: number, enabled = true) {
  return useQuery({
    queryKey: keys.shift(id),
    queryFn: () => request<Shift>('GET', `/shifts/${id}`),
    enabled,
  });
}

/** Parses free text into unsaved shifts. Nothing is saved. */
export function useParseShifts() {
  return useMutation({
    mutationFn: (text: string) => request<ShiftDraft[]>('POST', '/shifts/parse', { body: { text } }),
  });
}

export function useCreateShift() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ShiftCreate) => request<Shift>('POST', '/shifts', { body: data }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.shifts }),
  });
}

export function useUpdateShift() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: ShiftUpdate & { id: number }) =>
      request<Shift>('PATCH', `/shifts/${id}`, { body: data }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.shifts }),
  });
}
