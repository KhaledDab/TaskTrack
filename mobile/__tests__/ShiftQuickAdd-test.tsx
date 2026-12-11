import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ShiftQuickAdd } from '@/components/ShiftQuickAdd';
import { createWrapper, makeShift, mockFetch } from '@/test-utils';
import type { ShiftDraft } from '@/types/api';

const drafts: ShiftDraft[] = [
  { starts_at: '2026-12-08T06:00:00Z', ends_at: '2026-12-08T14:00:00Z', note: null },
  { starts_at: '2026-12-10T16:00:00Z', ends_at: '2026-12-10T21:00:00Z', note: 'בר' },
];

async function renderQuickAdd() {
  const { Wrapper } = createWrapper();
  await render(<ShiftQuickAdd />, { wrapper: Wrapper });
}

it('parses the text, saves every shift in order and confirms with undo', async () => {
  let nextId = 1;
  const calls = mockFetch(({ url, method, body }) => {
    if (url.endsWith('/shifts/parse')) return { body: drafts };
    if (method === 'POST') return { status: 201, body: makeShift({ id: nextId++, ...(body as object) }) };
    return { status: method === 'DELETE' ? 204 : 200, body: [] };
  });
  await renderQuickAdd();

  await fireEvent.changeText(screen.getByLabelText('New shifts'), 'shifts tomorrow 8-16 and Thursday 18-23 at the bar');
  await fireEvent(screen.getByLabelText('New shifts'), 'submitEditing');

  expect(await screen.findByText('Added 2 shifts')).toBeTruthy();
  const posts = calls.filter((c) => c.method === 'POST');
  expect(posts[0]).toMatchObject({ body: { text: 'shifts tomorrow 8-16 and Thursday 18-23 at the bar' } });
  expect(posts.slice(1).map((c) => c.body)).toEqual(drafts);
  expect(screen.getByLabelText('New shifts').props.value).toBe('');

  await fireEvent.press(screen.getByText('Undo'));
  await waitFor(() => expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(2));
});

it('keeps the text and shows the reason when no shift is found', async () => {
  const calls = mockFetch(() => ({
    status: 422,
    body: { detail: "No shift found. Try a day and hours, like 'shift tomorrow 8-16'" },
  }));
  await renderQuickAdd();

  await fireEvent.changeText(screen.getByLabelText('New shifts'), 'buy milk');
  await fireEvent.press(screen.getByLabelText('Add shifts'));

  expect(await screen.findByText(/No shift found/)).toBeTruthy();
  expect(screen.getByLabelText('New shifts').props.value).toBe('buy milk');
  expect(calls).toHaveLength(1);
});

it('removes already-saved shifts when a later one fails', async () => {
  const calls = mockFetch(({ url, method }) => {
    if (url.endsWith('/shifts/parse')) return { body: drafts };
    if (method === 'POST') {
      const saved = calls.filter((c) => c.method === 'POST' && !c.url.endsWith('/parse')).length;
      return saved === 1
        ? { status: 201, body: makeShift({ id: 5 }) }
        : { status: 422, body: { detail: 'A shift must end after it starts' } };
    }
    return { status: method === 'DELETE' ? 204 : 200, body: [] };
  });
  await renderQuickAdd();

  await fireEvent.changeText(screen.getByLabelText('New shifts'), 'two shifts');
  await fireEvent.press(screen.getByLabelText('Add shifts'));

  expect(await screen.findByText('A shift must end after it starts')).toBeTruthy();
  await waitFor(() => expect(calls.find((c) => c.method === 'DELETE')?.url).toMatch(/\/shifts\/5$/));
});
