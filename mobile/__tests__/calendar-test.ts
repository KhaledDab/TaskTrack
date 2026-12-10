import {
  dayAccessibilityLabel,
  dayLabel,
  dayMarker,
  monthGrid,
  monthLabel,
  monthOf,
  shiftMonth,
  tasksByDay,
  todayKey,
  WEEKDAYS,
} from '@/lib/calendar';
import { makeTask } from '@/test-utils';

describe('monthGrid', () => {
  it('lays out December 2026 in Sunday-first weeks padded from nearby months', () => {
    const weeks = monthGrid({ year: 2026, month: 12 }); // 1 Dec 2026 is a Tuesday

    expect(weeks).toHaveLength(5);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0].map((d) => d.day)).toEqual([29, 30, 1, 2, 3, 4, 5]);
    expect(weeks[0].map((d) => d.inMonth)).toEqual([false, false, true, true, true, true, true]);
    expect(weeks[0][0].key).toBe('2026-11-29');
    expect(weeks[4].map((d) => d.key)).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  it('needs six rows for a month that starts late in the week', () => {
    const weeks = monthGrid({ year: 2026, month: 8 }); // 1 Aug 2026 is a Saturday, 31 days
    expect(weeks).toHaveLength(6);
    expect(weeks[0][6]).toEqual({ key: '2026-08-01', day: 1, inMonth: true });
  });

  it('handles February in a leap year', () => {
    const days = monthGrid({ year: 2028, month: 2 }).flat().filter((d) => d.inMonth);
    expect(days).toHaveLength(29);
  });

  it('matches the weekday headers', () => {
    expect(WEEKDAYS[0]).toBe('Sun');
    expect(WEEKDAYS).toHaveLength(7);
  });
});

describe('tasksByDay', () => {
  it('groups by the Jerusalem date in winter (UTC+2), sorted by time', () => {
    const byDay = tasksByDay([
      makeTask({ id: 1, due_at: '2026-12-11T22:30:00Z' }), // Sat 12 Dec 00:30 local
      makeTask({ id: 2, due_at: '2026-12-11T21:59:00Z' }), // Fri 11 Dec 23:59 local
      makeTask({ id: 3, due_at: '2026-12-11T06:00:00Z' }), // Fri 11 Dec 08:00 local
      makeTask({ id: 4 }), // no deadline: not on the calendar
    ]);

    expect(byDay.get('2026-12-11')?.map((t) => t.id)).toEqual([3, 2]);
    expect(byDay.get('2026-12-12')?.map((t) => t.id)).toEqual([1]);
    expect([...byDay.keys()].sort()).toEqual(['2026-12-11', '2026-12-12']);
  });

  it('groups by the Jerusalem date in summer (UTC+3)', () => {
    const byDay = tasksByDay([
      makeTask({ id: 1, due_at: '2026-07-10T21:30:00Z' }), // Sat 11 Jul 00:30 local
      makeTask({ id: 2, due_at: '2026-07-10T20:30:00Z' }), // Fri 10 Jul 23:30 local
    ]);

    expect(byDay.get('2026-07-11')?.map((t) => t.id)).toEqual([1]);
    expect(byDay.get('2026-07-10')?.map((t) => t.id)).toEqual([2]);
  });

  it('uses the right date on daylight-saving change days', () => {
    const byDay = tasksByDay([
      makeTask({ id: 1, due_at: '2026-10-24T21:30:00Z' }), // Sun 25 Oct 00:30 local (still UTC+3)
      makeTask({ id: 2, due_at: '2026-10-25T21:30:00Z' }), // Sun 25 Oct 23:30 local (now UTC+2)
      makeTask({ id: 3, due_at: '2026-03-26T22:30:00Z' }), // Fri 27 Mar 00:30 local (still UTC+2)
      makeTask({ id: 4, due_at: '2026-03-27T21:30:00Z' }), // Sat 28 Mar 00:30 local (now UTC+3)
    ]);

    expect(byDay.get('2026-10-25')?.map((t) => t.id)).toEqual([1, 2]);
    expect(byDay.get('2026-03-27')?.map((t) => t.id)).toEqual([3]);
    expect(byDay.get('2026-03-28')?.map((t) => t.id)).toEqual([4]);
  });

  it('keeps done tasks so the calendar shows what was due', () => {
    const byDay = tasksByDay([makeTask({ id: 1, status: 'done', due_at: '2026-12-11T10:00:00Z' })]);
    expect(byDay.get('2026-12-11')?.map((t) => t.id)).toEqual([1]);
  });
});

describe('month helpers', () => {
  it('finds today in Jerusalem, even when UTC is still on the previous day', () => {
    expect(todayKey(new Date('2026-12-10T22:30:00Z'))).toBe('2026-12-11'); // winter, 00:30 local
    expect(todayKey(new Date('2026-07-10T21:30:00Z'))).toBe('2026-07-11'); // summer, 00:30 local
  });

  it('moves between months across year boundaries', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(monthOf('2026-12-11')).toEqual({ year: 2026, month: 12 });
  });

  it('formats labels', () => {
    expect(monthLabel({ year: 2026, month: 12 })).toBe('December 2026');
    expect(dayLabel('2026-12-11')).toBe('Friday 11 December');
  });
});

describe('dayMarker', () => {
  const now = new Date('2026-12-11T10:00:00Z'); // Fri 12:00 in Jerusalem

  it('shows up to three distinct areas of open tasks and counts overdue and done', () => {
    const marker = dayMarker(
      [
        makeTask({ id: 1, area: 'study', due_at: '2026-12-11T06:00:00Z' }), // overdue
        makeTask({ id: 2, area: 'study', due_at: '2026-12-11T12:00:00Z' }),
        makeTask({ id: 3, area: 'work', due_at: '2026-12-11T13:00:00Z' }),
        makeTask({ id: 4, area: 'tutoring', due_at: '2026-12-11T14:00:00Z' }),
        makeTask({ id: 5, area: 'personal', due_at: '2026-12-11T15:00:00Z' }),
        makeTask({ id: 6, area: 'projects', status: 'done', due_at: '2026-12-11T16:00:00Z' }),
      ],
      now,
    );

    expect(marker).toEqual({ areas: ['study', 'work', 'tutoring'], open: 5, overdue: 1, done: 1 });
  });

  it('counts overdue against the exact time in summer (UTC+3)', () => {
    const summerNow = new Date('2026-07-10T09:00:00Z'); // Fri 12:00 local
    const marker = dayMarker(
      [
        makeTask({ id: 1, area: 'work', due_at: '2026-07-10T08:59:00Z' }), // 11:59 local: overdue
        makeTask({ id: 2, area: 'work', due_at: '2026-07-10T09:01:00Z' }), // 12:01 local: not yet
      ],
      summerNow,
    );
    expect(marker).toEqual({ areas: ['work'], open: 2, overdue: 1, done: 0 });
  });

  it('is empty for a day without tasks', () => {
    expect(dayMarker([], now)).toEqual({ areas: [], open: 0, overdue: 0, done: 0 });
  });

  it('builds a screen-reader label', () => {
    expect(dayAccessibilityLabel('2026-12-11', { areas: ['study'], open: 2, overdue: 1, done: 1 })).toBe(
      'Friday 11 December, 2 open, 1 overdue, 1 done',
    );
    expect(dayAccessibilityLabel('2026-12-12', { areas: [], open: 0, overdue: 0, done: 0 })).toBe(
      'Saturday 12 December, no tasks',
    );
  });
});
