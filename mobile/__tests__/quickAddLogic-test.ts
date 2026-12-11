import { applyOverrides, isFocusShortcut, shortcutDue } from '@/lib/quickAdd';
import type { TaskDraft } from '@/types/api';

const draft: TaskDraft = {
  title: 'להכין שיעור',
  area: 'tutoring',
  priority: 'medium',
  due_at: '2026-12-11T12:00:00Z',
  estimated_minutes: 60,
  project_id: 4,
};

describe('applyOverrides', () => {
  it('lets corrections win, including clearing to null', () => {
    expect(applyOverrides(draft, { area: 'study', due_at: null, project_id: null })).toEqual({
      ...draft,
      area: 'study',
      due_at: null,
      project_id: null,
    });
    expect(applyOverrides(draft, {})).toEqual(draft);
  });
});

describe('shortcutDue', () => {
  const winter = new Date('2026-12-07T08:00:00Z'); // Mon 10:00, UTC+2
  const summer = new Date('2027-07-01T07:00:00Z'); // Thu 10:00, UTC+3

  it('keeps the time of day of the current deadline (winter)', () => {
    expect(shortcutDue('tomorrow', winter, '2026-12-11T12:00:00Z')).toBe('2026-12-08T12:00:00.000Z');
    expect(shortcutDue('nextWeek', winter, '2026-12-11T12:00:00Z')).toBe('2026-12-14T12:00:00.000Z');
  });

  it('uses end of day when there was no deadline (summer)', () => {
    expect(shortcutDue('today', summer, null)).toBe('2027-07-01T20:59:00.000Z');
  });

  it('clears the deadline for "No date"', () => {
    expect(shortcutDue('none', winter, draft.due_at)).toBeNull();
  });
});

describe('isFocusShortcut', () => {
  it.each([
    [{ key: 'n' }, true],
    [{ key: 'N', target: { tagName: 'BODY' } }, true],
    [{ key: 'n', target: { tagName: 'INPUT' } }, false],
    [{ key: 'n', target: { tagName: 'textarea' } }, false],
    [{ key: 'n', target: { tagName: 'DIV', isContentEditable: true } }, false],
    [{ key: 'n', ctrlKey: true }, false],
    [{ key: 'n', metaKey: true }, false],
    [{ key: 'm' }, false],
  ])('%j → %s', (event, expected) => {
    expect(isFocusShortcut(event)).toBe(expected);
  });
});
