import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { useShiftActions, useTaskActions } from '@/api/actions';
import { keys } from '@/api/hooks';
import { createWrapper, makeShift, makeTask, mockFetch } from '@/test-utils';
import type { Task } from '@/types/api';

afterEach(() => jest.useRealTimers());

const task = makeTask({ id: 7, title: 'Grade quizzes' });

/** Renders a button for one action so the toast it shows is on screen. */
async function setup(run: (actions: ReturnType<typeof useTaskActions>) => void) {
  const { Wrapper, queryClient } = createWrapper();
  queryClient.setQueryData(keys.taskList({}), [task, makeTask({ id: 8 })]);
  function Harness() {
    const actions = useTaskActions();
    return (
      <Pressable onPress={() => run(actions)}>
        <Text>go</Text>
      </Pressable>
    );
  }
  await render(<Harness />, { wrapper: Wrapper });
  await fireEvent.press(screen.getByText('go'));
  const hidden = () => queryClient.getQueryData<number[]>(keys.pendingDeletes('tasks')) ?? [];
  return { queryClient, hidden };
}

describe('remove', () => {
  it('hides the task at once and deletes only when the toast closes', async () => {
    jest.useFakeTimers();
    const calls = mockFetch(({ method }) => (method === 'GET' ? { body: [] } : { status: 204 }));
    const { hidden } = await setup((a) => a.remove(task));

    expect(hidden()).toEqual([7]);
    expect(screen.getByText('Deleted “Grade quizzes”')).toBeTruthy();
    expect(calls).toHaveLength(0);

    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(calls[0]).toMatchObject({ method: 'DELETE' });
    expect(calls[0].url).toMatch(/\/tasks\/7$/);
    await act(async () => {
      await Promise.resolve();
    });
    expect(hidden()).toEqual([]);
  });

  it('undo never sends the delete and restores the list', async () => {
    const calls = mockFetch(({ method }) => (method === 'GET' ? { body: [task, makeTask({ id: 8 })] } : { status: 204 }));
    const { hidden } = await setup((a) => a.remove(task));

    await fireEvent.press(screen.getByText('Undo'));

    expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(0);
    expect(hidden()).toEqual([]);
  });
});

describe('complete', () => {
  it('updates the cache optimistically, and undo reopens the task', async () => {
    const calls = mockFetch(({ body }) => ({ body: { ...task, ...(body as object) } }));
    const { queryClient } = await setup((a) => a.complete(task));

    const cached = queryClient.getQueryData<Task[]>(keys.taskList({}))!.find((t) => t.id === 7)!;
    expect(cached.status).toBe('done');
    expect(cached.completed_at).not.toBeNull();
    expect(screen.getByText('Completed “Grade quizzes”')).toBeTruthy();

    await fireEvent.press(screen.getByText('Undo'));

    await waitFor(() => expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(2));
    const patches = calls.filter((c) => c.method === 'PATCH').map((c) => c.body);
    expect(patches).toEqual([{ status: 'done' }, { status: 'todo' }]);
  });

  it('rolls back the cache when the server refuses', async () => {
    mockFetch(({ method }) => (method === 'PATCH' ? { status: 500, body: { detail: 'boom' } } : { body: [] }));
    const { queryClient } = await setup((a) => a.complete(task));

    await waitFor(() =>
      expect(queryClient.getQueryData<Task[]>(keys.taskList({}))?.find((t) => t.id === 7)?.status).toBe('todo'),
    );
    expect(await screen.findByText('boom')).toBeTruthy();
  });
});

it('create adds optimistically and offers undo, which deletes the new task', async () => {
  const created = makeTask({ id: 42, title: 'Buy milk' });
  const calls = mockFetch(({ method }) => (method === 'POST' ? { status: 201, body: created } : { status: 204 }));
  const { Wrapper, queryClient } = createWrapper();
  queryClient.setQueryData(keys.taskList({}), [task]);
  const { result } = await renderHook(() => useTaskActions(), { wrapper: Wrapper });

  let pending: Promise<Task> | undefined;
  await act(async () => {
    pending = result.current.create({ title: 'Buy milk', area: 'personal' });
  });
  await act(async () => {
    await pending;
  });

  expect(calls[0]).toMatchObject({ method: 'POST', body: { title: 'Buy milk', area: 'personal' } });
  await fireEvent.press(screen.getByText('Undo'));
  await waitFor(() => expect(calls[1]).toMatchObject({ method: 'DELETE' }));
  expect(calls[1].url).toMatch(/\/tasks\/42$/);
});

describe('shift remove', () => {
  async function setupShift(run: (actions: ReturnType<typeof useShiftActions>) => void) {
    const { Wrapper, queryClient } = createWrapper();
    function Harness() {
      const actions = useShiftActions();
      return (
        <Pressable onPress={() => run(actions)}>
          <Text>go</Text>
        </Pressable>
      );
    }
    await render(<Harness />, { wrapper: Wrapper });
    await fireEvent.press(screen.getByText('go'));
    return () => queryClient.getQueryData<number[]>(keys.pendingDeletes('shifts')) ?? [];
  }

  it('hides the shift and deletes only when the toast closes', async () => {
    jest.useFakeTimers();
    const calls = mockFetch(({ method }) => (method === 'GET' ? { body: [] } : { status: 204 }));
    const hidden = await setupShift((a) => a.remove(makeShift({ id: 9 })));

    expect(hidden()).toEqual([9]);
    expect(screen.getByText(/^Deleted shift .* 08:00$/)).toBeTruthy();
    expect(calls).toHaveLength(0);

    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(calls[0]).toMatchObject({ method: 'DELETE' });
    expect(calls[0].url).toMatch(/\/shifts\/9$/);
  });

  it('undo keeps the shift', async () => {
    const calls = mockFetch(() => ({ status: 204 }));
    const hidden = await setupShift((a) => a.remove(makeShift({ id: 9 })));

    await fireEvent.press(screen.getByText('Undo'));
    expect(hidden()).toEqual([]);
    expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(0);
  });
});
