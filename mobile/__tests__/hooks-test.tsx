import { act, renderHook, waitFor } from '@testing-library/react-native';

import { keys, useCreateTask, useParseShifts, useParseTask, useShifts, useTasks } from '@/api/hooks';
import { createWrapper, makeShift, makeTask, mockFetch } from '@/test-utils';

it('useTasks fetches with filters', async () => {
  const calls = mockFetch(() => ({ body: [makeTask()] }));
  const { Wrapper } = createWrapper();

  const { result } = await renderHook(() => useTasks({ area: 'work', status: 'todo' }), {
    wrapper: Wrapper,
  });

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data).toHaveLength(1);
  expect(calls[0].url).toMatch(/\/tasks\?area=work&status=todo$/);
});

it('useParseTask posts the text and returns the draft', async () => {
  const draft = { title: 'לקנות חלב', area: 'personal', priority: 'medium', due_at: null, estimated_minutes: 15, project_id: null };
  const calls = mockFetch(() => ({ body: draft }));
  const { Wrapper } = createWrapper();

  const { result } = await renderHook(() => useParseTask(), { wrapper: Wrapper });
  let returned: unknown;
  await act(async () => {
    returned = await result.current.mutateAsync('לקנות חלב');
  });

  expect(returned).toEqual(draft);
  expect(calls[0]).toMatchObject({ method: 'POST', body: { text: 'לקנות חלב' } });
});

it('useCreateTask refreshes task lists and project counts', async () => {
  mockFetch(() => ({ status: 201, body: makeTask() }));
  const { Wrapper, queryClient } = createWrapper();
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

  const { result } = await renderHook(() => useCreateTask(), { wrapper: Wrapper });
  await act(async () => {
    await result.current.mutateAsync({ title: 'x', area: 'study' });
  });

  expect(invalidate).toHaveBeenCalledWith({ queryKey: keys.tasks });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: keys.projects });
});

it('useTasks keeps tasks with a pending delete hidden, even after a refetch', async () => {
  mockFetch(() => ({ body: [makeTask({ id: 1 }), makeTask({ id: 2 })] }));
  const { Wrapper, queryClient } = createWrapper();
  queryClient.setQueryData(keys.pendingDeletes('tasks'), [2]);

  const { result } = await renderHook(() => useTasks(), { wrapper: Wrapper });

  await waitFor(() => expect(result.current.data?.map((t) => t.id)).toEqual([1]));
  await act(async () => {
    await result.current.refetch();
  });
  expect(result.current.data?.map((t) => t.id)).toEqual([1]);

  await act(async () => {
    queryClient.setQueryData(keys.pendingDeletes('tasks'), []);
  });
  await waitFor(() => expect(result.current.data?.map((t) => t.id)).toEqual([1, 2]));
});

it('useCreateTask adds the optimistic task only to unfiltered lists', async () => {
  mockFetch(() => new Error('offline'));
  const { Wrapper, queryClient } = createWrapper();
  queryClient.setQueryData(keys.taskList({}), []);
  queryClient.setQueryData(keys.taskList({ area: 'work' }), []);

  const { result } = await renderHook(() => useCreateTask(), { wrapper: Wrapper });
  await act(async () => {
    result.current.mutate({ title: 'x', area: 'study' });
  });

  await waitFor(() => expect(queryClient.getQueryData<unknown[]>(keys.taskList({}))).toHaveLength(1));
  expect(queryClient.getQueryData(keys.taskList({}))).toEqual([
    expect.objectContaining({ title: 'x', estimated_minutes: 30 }),
  ]);
  expect(queryClient.getQueryData(keys.taskList({ area: 'work' }))).toEqual([]);
});

it('useShifts asks for shifts from a start time and hides pending deletes', async () => {
  const calls = mockFetch(() => ({ body: [makeShift({ id: 1 }), makeShift({ id: 2 })] }));
  const { Wrapper, queryClient } = createWrapper();
  queryClient.setQueryData(keys.pendingDeletes('shifts'), [2]);

  const { result } = await renderHook(() => useShifts('2026-12-07T22:00:00.000Z'), { wrapper: Wrapper });

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(calls[0].url).toMatch(/\/shifts\?start=2026-12-07T22%3A00%3A00\.000Z$/);
  expect(result.current.data?.map((s) => s.id)).toEqual([1]);
});

it('useParseShifts posts the text and returns the drafts', async () => {
  const drafts = [{ starts_at: '2026-12-08T06:00:00Z', ends_at: '2026-12-08T14:00:00Z', note: null }];
  const calls = mockFetch(() => ({ body: drafts }));
  const { Wrapper } = createWrapper();

  const { result } = await renderHook(() => useParseShifts(), { wrapper: Wrapper });
  let returned: unknown;
  await act(async () => {
    returned = await result.current.mutateAsync('משמרת מחר 8-16');
  });

  expect(calls[0]).toMatchObject({ method: 'POST', body: { text: 'משמרת מחר 8-16' } });
  expect(calls[0].url).toMatch(/\/shifts\/parse$/);
  expect(returned).toEqual(drafts);
});
