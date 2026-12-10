import { useEffect, useRef, useState } from 'react';

import { monthOf, type Month } from '@/lib/calendar';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The calendar's selected day and visible month, kept in step:
 * - selecting a day (even a faded one from a nearby month) shows its month;
 * - changing month selects today if it's in that month, otherwise the 1st;
 * - at midnight, a selection still on the old "today" moves to the new today.
 */
export function useCalendarSelection(today: string) {
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState<Month>(() => monthOf(today));
  const previousToday = useRef(today);

  useEffect(() => {
    if (previousToday.current === today) return;
    if (selected === previousToday.current) {
      setSelected(today);
      setMonth(monthOf(today));
    }
    previousToday.current = today;
  }, [today, selected]);

  const select = (key: string) => {
    setSelected(key);
    setMonth(monthOf(key));
  };

  const showMonth = (next: Month) => {
    const current = monthOf(today);
    const isTodaysMonth = current.year === next.year && current.month === next.month;
    select(isTodaysMonth ? today : `${next.year}-${pad(next.month)}-01`);
  };

  return { selected, month, select, showMonth, goToToday: () => select(today) };
}
