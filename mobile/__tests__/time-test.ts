import {
  addDays,
  dueBucket,
  formatDay,
  formatDue,
  formatLongDate,
  formatRelativeDue,
  formatTime,
  fromLocalInput,
  greeting,
  localDateAfter,
  toLocalInput,
} from '@/lib/time';

describe('fromLocalInput (Asia/Jerusalem → UTC)', () => {
  it('converts winter time (UTC+2)', () => {
    expect(fromLocalInput('2026-12-11', '14:00')).toBe('2026-12-11T12:00:00.000Z');
  });

  it('converts summer time (UTC+3)', () => {
    expect(fromLocalInput('2027-07-01', '09:30')).toBe('2027-07-01T06:30:00.000Z');
  });

  it('defaults to 23:59 local when no time is given', () => {
    expect(fromLocalInput('2026-12-11')).toBe('2026-12-11T21:59:00.000Z');
    expect(fromLocalInput('2026-12-11', '  ')).toBe('2026-12-11T21:59:00.000Z');
  });

  it('handles the day DST starts (2027-03-26)', () => {
    expect(fromLocalInput('2027-03-26', '01:00')).toBe('2027-03-25T23:00:00.000Z');
    expect(fromLocalInput('2027-03-26', '12:00')).toBe('2027-03-26T09:00:00.000Z');
  });

  it.each([
    ['2026-02-30', ''],
    ['2026-13-01', ''],
    ['11/12/2026', ''],
    ['2026-12-11', '25:00'],
    ['2026-12-11', '9am'],
    ['', ''],
  ])('rejects invalid input %s %s', (date, time) => {
    expect(fromLocalInput(date, time)).toBeNull();
  });
});

describe('toLocalInput', () => {
  it('gives the Jerusalem date and time', () => {
    expect(toLocalInput('2026-12-11T22:30:00Z')).toEqual({ date: '2026-12-12', time: '00:30' });
  });

  it('round-trips with fromLocalInput', () => {
    const { date, time } = toLocalInput('2027-07-01T06:30:00.000Z');
    expect(fromLocalInput(date, time)).toBe('2027-07-01T06:30:00.000Z');
  });
});

describe('formatDue', () => {
  // Monday 2026-12-07 10:00 in Jerusalem
  const now = new Date('2026-12-07T08:00:00Z');

  it.each([
    ['2026-12-07T12:00:00Z', 'Today 14:00'],
    ['2026-12-08T21:59:00Z', 'Tomorrow'],
    ['2026-12-06T07:00:00Z', 'Yesterday 09:00'],
    ['2026-12-11T12:00:00Z', 'Fri 14:00'],
    ['2026-12-25T21:59:00Z', 'Fri 25 Dec'],
  ])('%s → %s', (due, label) => {
    expect(formatDue(due, now)).toBe(label);
  });

  it('uses the Jerusalem calendar day, not the UTC one', () => {
    const lateNight = new Date('2026-12-07T22:30:00Z'); // 00:30 on Dec 8 in Jerusalem
    expect(formatDue('2026-12-08T10:00:00Z', lateNight)).toBe('Today 12:00');
  });
});

describe('dueBucket', () => {
  const now = new Date('2026-12-07T08:00:00Z'); // Monday 10:00 in Jerusalem

  it.each([
    [null, 'none'],
    ['2026-12-07T07:00:00Z', 'overdue'],
    ['2026-12-07T21:59:00Z', 'today'],
    ['2026-12-08T08:00:00Z', 'tomorrow'],
    ['2026-12-09T08:00:00Z', 'week'],
    ['2026-12-13T21:59:00Z', 'week'],
    ['2026-12-14T08:00:00Z', 'later'],
  ] as const)('%s → %s', (due, bucket) => {
    expect(dueBucket(due, now)).toBe(bucket);
  });

  it('uses the Jerusalem day in summer (UTC+3)', () => {
    const summer = new Date('2027-07-01T20:30:00Z'); // 23:30 on Jul 1 local
    expect(dueBucket('2027-07-01T21:30:00Z', summer)).toBe('tomorrow'); // 00:30 Jul 2 local
  });
});

describe('formatRelativeDue', () => {
  const winter = new Date('2026-12-07T08:00:00Z'); // 10:00 local (UTC+2)
  const summer = new Date('2027-07-01T07:00:00Z'); // 10:00 local (UTC+3)

  it.each([
    [winter, '2026-12-07T08:45:00Z', 'in 45m'],
    [winter, '2026-12-07T10:00:00Z', 'in 2h'],
    [winter, '2026-12-07T21:59:00Z', 'Today'], // end of day, no time
    [winter, '2026-12-07T07:00:00Z', 'Today 09:00'], // overdue
    [winter, '2026-12-11T12:00:00Z', 'Fri 14:00'],
    [summer, '2027-07-01T09:00:00Z', 'in 2h'],
    [summer, '2027-07-02T09:00:00Z', 'Tomorrow 12:00'],
  ])('%s: %s → %s', (now, due, label) => {
    expect(formatRelativeDue(due, now)).toBe(label);
  });
});

describe('greeting and date', () => {
  it.each([
    ['2026-12-07T05:00:00Z', 'Good morning'], // 07:00 winter
    ['2027-07-01T10:00:00Z', 'Good afternoon'], // 13:00 summer
    ['2026-12-07T18:00:00Z', 'Good evening'], // 20:00 winter
    ['2026-12-07T00:30:00Z', 'Good evening'], // 02:30 winter
  ])('%s → %s', (iso, text) => {
    expect(greeting(new Date(iso))).toBe(text);
  });

  it('formats the local date', () => {
    expect(formatLongDate(new Date('2026-12-07T22:30:00Z'))).toBe('Tuesday 8 December');
  });

  it('adds local days across month and DST boundaries', () => {
    expect(localDateAfter(new Date('2026-12-30T22:30:00Z'), 2)).toBe('2027-01-02');
    expect(localDateAfter(new Date('2027-03-25T12:00:00Z'), 1)).toBe('2027-03-26');
  });
});

describe('formatDay, formatTime and addDays', () => {
  const now = new Date('2026-12-07T19:30:00Z'); // Monday 21:30 in Jerusalem

  it('labels days by the Jerusalem calendar', () => {
    expect(formatDay('2026-12-07T21:59:00Z', now)).toBe('Today');
    expect(formatDay('2026-12-07T22:00:00Z', now)).toBe('Tomorrow'); // midnight local
    expect(formatDay('2026-12-06T10:00:00Z', now)).toBe('Yesterday');
    expect(formatDay('2026-12-10T10:00:00Z', now)).toBe('Thu');
    expect(formatDay('2026-12-20T10:00:00Z', now)).toBe('Sun 20 Dec');
  });

  it('gives local wall-clock times in winter and summer', () => {
    expect(formatTime('2026-12-08T06:00:00Z')).toBe('08:00');
    expect(formatTime('2027-07-01T06:00:00Z')).toBe('09:00');
  });

  it('adds calendar days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });
});
