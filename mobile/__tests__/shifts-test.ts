import {
  emptyShiftForm,
  formatShiftTimes,
  formToShift,
  groupShiftsByDay,
  shiftMinutes,
  shiftToForm,
  weekSummary,
} from '@/lib/shifts';
import { makeShift } from '@/test-utils';

const now = new Date('2026-12-07T19:30:00Z'); // Monday 21:30 in Jerusalem

describe('formatShiftTimes and shiftMinutes', () => {
  it('shows local winter times', () => {
    const shift = makeShift();
    expect(formatShiftTimes(shift)).toBe('08:00–16:00');
    expect(shiftMinutes(shift)).toBe(480);
  });

  it('shows local summer times (UTC+3)', () => {
    expect(formatShiftTimes(makeShift({ starts_at: '2027-07-01T05:00:00Z', ends_at: '2027-07-01T13:30:00Z' }))).toBe(
      '08:00–16:30',
    );
  });

  it('marks a shift that ends the next day', () => {
    const night = makeShift({ starts_at: '2026-12-08T20:00:00Z', ends_at: '2026-12-09T04:00:00Z' });
    expect(formatShiftTimes(night)).toBe('22:00–06:00 +1');
    expect(shiftMinutes(night)).toBe(480);
  });
});

describe('groupShiftsByDay', () => {
  it('groups by the local start day in time order, with friendly labels', () => {
    const days = groupShiftsByDay(
      [
        makeShift({ id: 3, starts_at: '2026-12-20T06:00:00Z', ends_at: '2026-12-20T14:00:00Z' }),
        makeShift({ id: 2, starts_at: '2026-12-08T15:00:00Z', ends_at: '2026-12-08T20:00:00Z' }),
        makeShift({ id: 1 }),
        // 23:30 UTC Dec 8 is already Dec 9 in Jerusalem
        makeShift({ id: 4, starts_at: '2026-12-08T23:30:00Z', ends_at: '2026-12-09T05:00:00Z' }),
      ],
      now,
    );
    expect(days.map((d) => [d.date, d.label, d.shifts.map((s) => s.id)])).toEqual([
      ['2026-12-08', 'Tomorrow', [1, 2]],
      ['2026-12-09', 'Wed', [4]],
      ['2026-12-20', 'Sun 20 Dec', [3]],
    ]);
  });
});

describe('weekSummary', () => {
  it('counts shifts and hours in the next 7 days only', () => {
    const shifts = [
      makeShift({ id: 1 }),
      makeShift({ id: 2, starts_at: '2026-12-10T16:00:00Z', ends_at: '2026-12-10T20:30:00Z' }),
      makeShift({ id: 3, starts_at: '2026-12-20T06:00:00Z', ends_at: '2026-12-20T14:00:00Z' }),
    ];
    expect(weekSummary(shifts, now)).toBe('2 shifts · 12h 30m in the next 7 days');
    expect(weekSummary([makeShift()], now)).toBe('1 shift · 8h in the next 7 days');
    expect(weekSummary([], now)).toBeNull();
  });
});

describe('shift form', () => {
  it('round-trips a shift through the form', () => {
    const shift = makeShift({ note: 'בר' });
    const form = shiftToForm(shift);
    expect(form).toEqual({ date: '2026-12-08', start: '08:00', end: '16:00', note: 'בר' });
    expect(formToShift(form)).toEqual({
      ok: true,
      data: { starts_at: '2026-12-08T06:00:00.000Z', ends_at: '2026-12-08T14:00:00.000Z', note: 'בר' },
    });
  });

  it('moves an end at or before the start to the next day', () => {
    const night = formToShift({ date: '2026-12-31', start: '22:00', end: '06:00', note: '' });
    expect(night).toEqual({
      ok: true,
      data: { starts_at: '2026-12-31T20:00:00.000Z', ends_at: '2027-01-01T04:00:00.000Z', note: null },
    });
    const fullDay = formToShift({ date: '2026-12-08', start: '09:00', end: '09:00', note: '' });
    expect(fullDay.ok && fullDay.data.ends_at).toBe('2026-12-09T07:00:00.000Z');
  });

  it('uses the summer offset', () => {
    const result = formToShift({ date: '2027-07-01', start: '08:00', end: '16:00', note: ' Café ' });
    expect(result).toEqual({
      ok: true,
      data: { starts_at: '2027-07-01T05:00:00.000Z', ends_at: '2027-07-01T13:00:00.000Z', note: 'Café' },
    });
  });

  it.each([
    [{ start: '' }, 'Add a start and an end time'],
    [{ end: ' ' }, 'Add a start and an end time'],
    [{ date: '2026-02-30' }, 'Use date YYYY-MM-DD and times HH:MM'],
    [{ start: '8am' }, 'Use date YYYY-MM-DD and times HH:MM'],
  ])('rejects %p', (overrides, error) => {
    const form = { ...emptyShiftForm('2026-12-08'), start: '08:00', end: '16:00', ...overrides };
    expect(formToShift(form)).toEqual({ ok: false, error });
  });
});
