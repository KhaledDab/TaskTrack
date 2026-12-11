import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { request } from '@/api/client';
import { keys, useCreateShift, useCreateTask, useUpdateTask, type DeleteKind } from '@/api/hooks';
import { useToast } from '@/components/Toast';
import { haptics } from '@/lib/haptics';
import { formatDay, formatTime } from '@/lib/time';
import type { Project, Shift, ShiftCreate, Task, TaskCreate } from '@/types/api';

type Kind = DeleteKind;

/** Hides an id until its delete settles (see usePendingDeletes). */
function usePending() {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const edit = (kind: Kind, change: (ids: number[]) => number[]) =>
      queryClient.setQueryData<number[]>(keys.pendingDeletes(kind), (ids) => change(ids ?? []));
    return {
      add: (kind: Kind, id: number) => edit(kind, (ids) => [...ids, id]),
      remove: (kind: Kind, id: number) => edit(kind, (ids) => ids.filter((x) => x !== id)),
    };
  }, [queryClient]);
}

const short = (title: string) => (title.length > 40 ? `${title.slice(0, 39)}…` : title);

/**
 * Task actions with feedback and undo. Deletes are deferred: the task is hidden at once
 * (even across refetches) and the DELETE is sent only when the toast closes without "Undo".
 */
export function useTaskActions() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const pending = usePending();

  const refresh = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.tasks }),
        queryClient.invalidateQueries({ queryKey: keys.projects }),
      ]),
    [queryClient],
  );

  const sendDelete = useCallback(
    (id: number) =>
      request<void>('DELETE', `/tasks/${id}`)
        .catch(() => toast.show({ message: 'Could not delete the task. It is back in your list.' }))
        .then(refresh)
        .finally(() => pending.remove('tasks', id)),
    [pending, refresh, toast],
  );

  const create = useCallback(
    async (data: TaskCreate) => {
      const task = await createTask.mutateAsync(data);
      haptics.tap();
      toast.show({
        message: `Added “${short(task.title)}”`,
        actionLabel: 'Undo',
        onAction: () => void sendDelete(task.id),
      });
      return task;
    },
    [createTask, sendDelete, toast],
  );

  const setStatus = useCallback(
    (task: Task, status: Task['status']) => {
      updateTask
        .mutateAsync({ id: task.id, status })
        .catch((error: Error) => toast.show({ message: error.message }));
      if (status !== 'done') return;
      toast.show({
        message: `Completed “${short(task.title)}”`,
        actionLabel: 'Undo',
        onAction: () =>
          void updateTask
            .mutateAsync({ id: task.id, status: 'todo' })
            .catch((error: Error) => toast.show({ message: error.message })),
      });
    },
    [toast, updateTask],
  );

  const remove = useCallback(
    (task: Task) => {
      pending.add('tasks', task.id);
      haptics.warning();
      toast.show({
        message: `Deleted “${short(task.title)}”`,
        actionLabel: 'Undo',
        onAction: () => pending.remove('tasks', task.id),
        onDismiss: () => void sendDelete(task.id),
      });
    },
    [pending, sendDelete, toast],
  );

  return useMemo(
    () => ({
      create,
      complete: (task: Task) => setStatus(task, 'done'),
      reopen: (task: Task) => setStatus(task, 'todo'),
      remove,
    }),
    [create, remove, setStatus],
  );
}

/** Project archive and delete, both with undo (delete is deferred like tasks). */
export function useProjectActions() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const refresh = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.projects }),
        queryClient.invalidateQueries({ queryKey: keys.tasks }),
      ]),
    [queryClient],
  );

  const pending = usePending();
  const hide = useCallback(
    (project: Project) =>
      queryClient.setQueryData<Project[]>(keys.projects, (old) => old?.filter((p) => p.id !== project.id)),
    [queryClient],
  );

  const fail = useCallback(
    (error: Error) => {
      toast.show({ message: error.message });
      return refresh();
    },
    [refresh, toast],
  );

  return useMemo(
    () => ({
      archive: (project: Project) => {
        hide(project);
        toast.show({
          message: `Archived “${short(project.name)}”`,
          actionLabel: 'Undo',
          onAction: () =>
            void request('PATCH', `/projects/${project.id}`, { body: { archived: false } }).then(
              refresh,
              fail,
            ),
        });
        void request('PATCH', `/projects/${project.id}`, { body: { archived: true } }).then(refresh, fail);
      },
      remove: (project: Project) => {
        pending.add('projects', project.id);
        haptics.warning();
        toast.show({
          message: `Deleted “${short(project.name)}”`,
          actionLabel: 'Undo',
          onAction: () => pending.remove('projects', project.id),
          onDismiss: () =>
            void request('DELETE', `/projects/${project.id}`)
              .then(refresh, fail)
              .finally(() => pending.remove('projects', project.id)),
        });
      },
    }),
    [fail, hide, pending, refresh, toast],
  );
}

const shiftLabel = (shift: Shift) => `${formatDay(shift.starts_at, new Date())} ${formatTime(shift.starts_at)}`;

/**
 * Shift actions with undo. `createMany` saves parsed shifts in order (one toast for all);
 * deletes are deferred like tasks.
 */
export function useShiftActions() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const createShift = useCreateShift();
  const pending = usePending();

  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: keys.shifts }), [queryClient]);

  const sendDelete = useCallback(
    (ids: number[]) =>
      Promise.all(ids.map((id) => request<void>('DELETE', `/shifts/${id}`)))
        .catch(() => toast.show({ message: 'Could not delete the shift. It is back in your list.' }))
        .then(refresh)
        .finally(() => ids.forEach((id) => pending.remove('shifts', id))),
    [pending, refresh, toast],
  );

  const createMany = useCallback(
    async (data: ShiftCreate[]) => {
      const created: Shift[] = [];
      try {
        for (const item of data) created.push(await createShift.mutateAsync(item));
      } catch (error) {
        // Keep the batch all-or-nothing: remove the ones already saved.
        if (created.length) void sendDelete(created.map((s) => s.id));
        throw error;
      }
      haptics.tap();
      toast.show({
        message: created.length === 1 ? `Added shift ${shiftLabel(created[0])}` : `Added ${created.length} shifts`,
        actionLabel: 'Undo',
        onAction: () => void sendDelete(created.map((s) => s.id)),
      });
      return created;
    },
    [createShift, sendDelete, toast],
  );

  const remove = useCallback(
    (shift: Shift) => {
      pending.add('shifts', shift.id);
      haptics.warning();
      toast.show({
        message: `Deleted shift ${shiftLabel(shift)}`,
        actionLabel: 'Undo',
        onAction: () => pending.remove('shifts', shift.id),
        onDismiss: () => void sendDelete([shift.id]),
      });
    },
    [pending, sendDelete, toast],
  );

  return useMemo(() => ({ createMany, remove }), [createMany, remove]);
}
