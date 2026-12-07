import { daySummary, filterTasks, groupTasks, parseFilter, summaryText } from '@/lib/tasks';
import { makeTask } from '@/test-utils';

const now = new Date('2026-12-07T08:00:00Z'); // Monday 10:00 in Jerusalem

describe('groupTasks', () => {
  it('orders sections, hides empty ones and keeps only done-today tasks', () => {
    const tasks = [
      makeTask({ id: 1, due_at: '2026-12-09T08:00:00Z' }), // week
      makeTask({ id: 2 }), // no deadline
      makeTask({ id: 3, due_at: '2026-12-06T08:00:00Z' }), // overdue
      makeTask({ id: 4, status: 'done', completed_at: '2026-12-07T07:00:00Z' }), // done today
      makeTask({ id: 5, status: 'done', completed_at: '2026-12-05T07:00:00Z' }), // done earlier
      makeTask({ id: 6, due_at: '2026-12-08T08:00:00Z' }), // tomorrow
      makeTask({ id: 7, due_at: '2027-01-20T08:00:00Z' }), // later
      makeTask({ id: 8, due_at: '2026-12-07T15:00:00Z' }), // today
    ];

    const sections = groupTasks(tasks, now);

    expect(sections.map((s) => [s.title, s.data.map((t) => t.id), s.collapsible])).toEqual([
      ['Overdue', [3], false],
      ['Today', [8], false],
      ['Tomorrow', [6], false],
      ['This week', [1], false],
      ['Later', [7], true],
      ['No deadline', [2], true],
      ['Done today', [4], true],
    ]);
  });

  it('returns no sections for no tasks', () => {
    expect(groupTasks([], now)).toEqual([]);
  });
});

describe('daySummary', () => {
  it('counts today, overdue and done today', () => {
    const summary = daySummary(
      [
        makeTask({ due_at: '2026-12-07T15:00:00Z' }),
        makeTask({ due_at: '2026-12-07T16:00:00Z' }),
        makeTask({ due_at: '2026-12-06T08:00:00Z' }),
        makeTask({ status: 'done', completed_at: '2026-12-07T06:00:00Z' }),
        makeTask({ status: 'done', completed_at: '2026-12-01T06:00:00Z' }),
        makeTask({ due_at: '2026-12-09T08:00:00Z' }),
      ],
      now,
    );
    expect(summary).toEqual({ today: 2, overdue: 1, done: 1, total: 4, cleared: false });
    expect(summaryText(summary)).toBe('2 today · 1 overdue · 1 done');
  });

  it('celebrates a cleared day', () => {
    const summary = daySummary([makeTask({ status: 'done', completed_at: '2026-12-07T06:00:00Z' })], now);
    expect(summary.cleared).toBe(true);
    expect(summaryText(summary)).toBe('All clear for today · 1 done');
  });

  it('handles a day with nothing due', () => {
    const summary = daySummary([makeTask()], now);
    expect(summary).toMatchObject({ total: 0, cleared: false });
    expect(summaryText(summary)).toBe('Nothing due today');
    expect(summaryText({ ...summary, today: 3, total: 3 })).toBe('3 today');
  });
});

describe('filters', () => {
  it('parses valid URL params and ignores junk', () => {
    expect(parseFilter({ area: 'study', project: '3' })).toEqual({ area: 'study', projectId: 3 });
    expect(parseFilter({ area: 'nope', project: 'x' })).toEqual({ area: null, projectId: null });
    expect(parseFilter({ area: ['study'], project: '-1' })).toEqual({ area: null, projectId: null });
  });

  it('filters by area and project', () => {
    const tasks = [
      makeTask({ id: 1, area: 'study', project_id: 3 }),
      makeTask({ id: 2, area: 'work' }),
      makeTask({ id: 3, area: 'study' }),
    ];
    expect(filterTasks(tasks, { area: 'study', projectId: null }).map((t) => t.id)).toEqual([1, 3]);
    expect(filterTasks(tasks, { area: null, projectId: 3 }).map((t) => t.id)).toEqual([1]);
    expect(filterTasks(tasks, { area: null, projectId: null })).toHaveLength(3);
  });
});
