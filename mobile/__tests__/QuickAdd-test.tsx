import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { QuickAdd } from '@/components/QuickAdd';
import { createWrapper, makeTask, mockFetch } from '@/test-utils';
import type { Project, TaskDraft } from '@/types/api';

const projects: Project[] = [
  {
    id: 4,
    name: 'Life OS',
    area: 'projects',
    archived: false,
    created_at: '2026-12-01T10:00:00Z',
    open_task_count: 0,
  },
];

const draft: TaskDraft = {
  title: 'لازم أصلح ה-login bug',
  area: 'projects',
  priority: 'high',
  due_at: null,
  estimated_minutes: 45,
  project_id: 4,
};

const TEXT = 'لازم أصلح ה-login bug ב-Life OS';

function handler({ url }: { url: string }) {
  return url.endsWith('/tasks/parse') ? { body: draft } : { status: 201, body: makeTask({ title: draft.title }) };
}

async function renderQuickAdd(previewDelayMs = 0) {
  const { Wrapper } = createWrapper();
  await render(<QuickAdd projects={projects} previewDelayMs={previewDelayMs} />, { wrapper: Wrapper });
}

it('shows live preview chips while typing, then saves on Enter', async () => {
  const calls = mockFetch(handler);
  await renderQuickAdd();

  await fireEvent.changeText(screen.getByLabelText('New task'), TEXT);

  expect(await screen.findByLabelText('Area: Projects. Change')).toBeTruthy();
  expect(screen.getByText('No date')).toBeTruthy();
  expect(screen.getByText('High priority')).toBeTruthy();
  expect(screen.getByLabelText('Time needed: about 45 minutes. Change')).toBeTruthy();
  expect(screen.getByText('Life OS ×')).toBeTruthy();
  expect(calls[0]).toMatchObject({ method: 'POST', body: { text: TEXT } });

  await fireEvent(screen.getByLabelText('New task'), 'submitEditing');

  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls[1]).toMatchObject({ method: 'POST', body: draft });
  expect(screen.getByLabelText('New task').props.value).toBe('');
  expect(await screen.findByText(`Added “${draft.title}”`)).toBeTruthy();
});

it('saves the user’s chip corrections over the parser’s guess', async () => {
  const calls = mockFetch(handler);
  await renderQuickAdd();

  await fireEvent.changeText(screen.getByLabelText('New task'), TEXT);
  await fireEvent.press(await screen.findByLabelText('Area: Projects. Change'));
  await fireEvent.press(screen.getByText('Study'));
  await fireEvent.press(screen.getByLabelText('High priority. Change'));
  await fireEvent.press(screen.getByText('Low'));
  await fireEvent.press(screen.getByLabelText('Project: Life OS. Remove'));
  await fireEvent.press(screen.getByLabelText('Add task'));

  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls[1].body).toEqual({ ...draft, area: 'study', priority: 'low', project_id: null });
});

it('changes the time estimate from the duration chip', async () => {
  const calls = mockFetch(handler);
  await renderQuickAdd();

  await fireEvent.changeText(screen.getByLabelText('New task'), TEXT);
  await fireEvent.press(await screen.findByText('~45m'));
  await fireEvent.press(screen.getByLabelText('2 hours'));
  expect(screen.getByText('~2h')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Add task'));

  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls[1].body).toEqual({ ...draft, estimated_minutes: 120 });
});

it('sets a deadline from a date shortcut', async () => {
  const calls = mockFetch(handler);
  await renderQuickAdd();

  await fireEvent.changeText(screen.getByLabelText('New task'), TEXT);
  await fireEvent.press(await screen.findByText('No date'));
  await fireEvent.press(screen.getByText('Tomorrow'));
  await fireEvent.press(screen.getByLabelText('Add task'));

  await waitFor(() => expect(calls).toHaveLength(2));
  expect((calls[1].body as TaskDraft).due_at).toMatch(/T2[01]:59:00\.000Z$/); // 23:59 Jerusalem
});

it('parses and saves in one step when Enter comes before the preview', async () => {
  const calls = mockFetch(handler);
  await renderQuickAdd(60_000);

  await fireEvent.changeText(screen.getByLabelText('New task'), TEXT);
  await fireEvent(screen.getByLabelText('New task'), 'submitEditing');

  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls[0].url).toMatch(/\/tasks\/parse$/);
  expect(calls[1]).toMatchObject({ method: 'POST', body: draft });
  expect(calls[1].url).toMatch(/\/tasks$/);
});

it('shows the server error when parsing fails', async () => {
  mockFetch(() => ({ status: 503, body: { detail: 'GEMINI_API_KEY is not set' } }));
  await renderQuickAdd(60_000);

  await fireEvent.changeText(screen.getByLabelText('New task'), 'anything');
  await fireEvent.press(screen.getByLabelText('Add task'));

  expect(await screen.findByText('GEMINI_API_KEY is not set')).toBeTruthy();
  expect(screen.getByLabelText('New task').props.value).toBe('anything');
});

it('does not call the server for blank or very short input', async () => {
  const calls = mockFetch(handler);
  await renderQuickAdd();

  await fireEvent.changeText(screen.getByLabelText('New task'), '   ');
  await fireEvent.press(screen.getByLabelText('Add task'));
  await fireEvent.changeText(screen.getByLabelText('New task'), 'ab');
  await new Promise((r) => setTimeout(r, 20));

  expect(calls).toHaveLength(0);
});

it('parses the same text again for a new task instead of reusing an old draft', async () => {
  const calls = mockFetch(handler);
  await renderQuickAdd(60_000);

  for (let i = 0; i < 2; i++) {
    await fireEvent.changeText(screen.getByLabelText('New task'), 'call mom tomorrow');
    await fireEvent(screen.getByLabelText('New task'), 'submitEditing');
    await waitFor(() => expect(calls).toHaveLength(2 * (i + 1)));
  }

  expect(calls.filter((c) => c.url.endsWith('/tasks/parse'))).toHaveLength(2);
});
