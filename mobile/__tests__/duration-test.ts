import { describeDuration, formatDuration, parseMinutes } from '@/lib/duration';

describe('formatDuration', () => {
  it.each([
    [5, '5m'],
    [45, '45m'],
    [60, '1h'],
    [90, '1h 30m'],
    [1440, '24h'],
  ])('%p minutes → %p', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});

describe('describeDuration', () => {
  it.each([
    [1, '1 minute'],
    [45, '45 minutes'],
    [60, '1 hour'],
    [121, '2 hours 1 minute'],
  ])('%p minutes → %p', (minutes, text) => {
    expect(describeDuration(minutes)).toBe(text);
  });
});

describe('parseMinutes', () => {
  it('accepts whole minutes within 1 to 1440', () => {
    expect(parseMinutes('1')).toBe(1);
    expect(parseMinutes(' 90 ')).toBe(90);
    expect(parseMinutes('1440')).toBe(1440);
  });

  it('accepts digits typed on an Arabic keyboard', () => {
    expect(parseMinutes('٣٠')).toBe(30);
    expect(parseMinutes('۹۰')).toBe(90);
  });

  it.each(['', '0', '1441', '1.5', '-5', '2h', '٣٫٥'])('rejects %p', (input) => {
    expect(parseMinutes(input)).toBeNull();
  });
});
