import { act, renderHook } from '@testing-library/react-native';

import { useCalendarSelection } from '@/lib/useCalendarSelection';
import { useNow } from '@/lib/useNow';

describe('useCalendarSelection', () => {
  it('starts on today and its month', async () => {
    const { result } = await renderHook(() => useCalendarSelection('2026-12-10'));
    expect(result.current.selected).toBe('2026-12-10');
    expect(result.current.month).toEqual({ year: 2026, month: 12 });
  });

  it('shows the month of a selected faded day from the next month', async () => {
    const { result } = await renderHook(() => useCalendarSelection('2026-12-10'));
    await act(async () => result.current.select('2027-01-02'));
    expect(result.current.selected).toBe('2027-01-02');
    expect(result.current.month).toEqual({ year: 2027, month: 1 });
  });

  it('selects the 1st when changing month, or today in today’s month', async () => {
    const { result } = await renderHook(() => useCalendarSelection('2026-12-10'));

    await act(async () => result.current.showMonth({ year: 2027, month: 1 }));
    expect(result.current.selected).toBe('2027-01-01');
    expect(result.current.month).toEqual({ year: 2027, month: 1 });

    await act(async () => result.current.showMonth({ year: 2026, month: 12 }));
    expect(result.current.selected).toBe('2026-12-10');
  });

  it('jumps back to today', async () => {
    const { result } = await renderHook(() => useCalendarSelection('2026-12-10'));
    await act(async () => result.current.showMonth({ year: 2027, month: 3 }));
    await act(async () => result.current.goToToday());
    expect(result.current.selected).toBe('2026-12-10');
    expect(result.current.month).toEqual({ year: 2026, month: 12 });
  });

  it('follows today across midnight, also into a new month', async () => {
    const { result, rerender } = await renderHook(({ today }: { today: string }) => useCalendarSelection(today), {
      initialProps: { today: '2026-12-31' },
    });
    await rerender({ today: '2027-01-01' });
    expect(result.current.selected).toBe('2027-01-01');
    expect(result.current.month).toEqual({ year: 2027, month: 1 });
  });

  it('keeps a day the user picked when midnight passes', async () => {
    const { result, rerender } = await renderHook(({ today }: { today: string }) => useCalendarSelection(today), {
      initialProps: { today: '2026-12-10' },
    });
    await act(async () => result.current.select('2026-12-20'));
    await rerender({ today: '2026-12-11' });
    expect(result.current.selected).toBe('2026-12-20');
  });
});

describe('useNow', () => {
  afterEach(() => jest.useRealTimers());

  it('advances every minute and stops when unmounted', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-10T21:59:30Z') });
    const { result, unmount } = await renderHook(() => useNow());
    expect(result.current.toISOString()).toBe('2026-12-10T21:59:30.000Z');

    await act(async () => jest.advanceTimersByTime(60_000));
    expect(result.current.toISOString()).toBe('2026-12-10T22:00:30.000Z');

    const clear = jest.spyOn(globalThis, 'clearInterval');
    await unmount();
    expect(clear).toHaveBeenCalled();
    clear.mockRestore();
  });
});
