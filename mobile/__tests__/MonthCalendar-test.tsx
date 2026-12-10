import { fireEvent, render, screen } from '@testing-library/react-native';

import { MonthCalendar } from '@/components/MonthCalendar';
import { tasksByDay } from '@/lib/calendar';
import { makeTask } from '@/test-utils';

const now = new Date('2026-12-11T10:00:00Z'); // Fri 11 Dec, 12:00 in Jerusalem

function setup(overrides: Partial<Parameters<typeof MonthCalendar>[0]> = {}) {
  const props = {
    month: { year: 2026, month: 12 },
    byDay: tasksByDay([
      makeTask({ id: 1, area: 'study', due_at: '2026-12-11T06:00:00Z' }), // overdue today
      makeTask({ id: 2, area: 'work', due_at: '2026-12-15T10:00:00Z' }),
      makeTask({ id: 3, status: 'done', due_at: '2026-12-09T10:00:00Z' }),
    ]),
    todayKey: '2026-12-11',
    selectedKey: '2026-12-11',
    now,
    onMonthChange: jest.fn(),
    onSelect: jest.fn(),
    onToday: jest.fn(),
    ...overrides,
  };
  return props;
}

it('shows the month and labels each day with its tasks for screen readers', async () => {
  await render(<MonthCalendar {...setup()} />);

  expect(screen.getByText('December 2026')).toBeTruthy();
  const today = screen.getByLabelText('Friday 11 December, 1 open, 1 overdue');
  expect(today.props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByLabelText('Tuesday 15 December, 1 open')).toBeTruthy();
  expect(screen.getByLabelText('Wednesday 9 December, 1 done')).toBeTruthy();
  expect(screen.getByLabelText('Thursday 31 December, no tasks')).toBeTruthy();
});

it('selects a day, including a faded day from the next month', async () => {
  const props = setup();
  await render(<MonthCalendar {...props} />);

  await fireEvent.press(screen.getByLabelText('Tuesday 15 December, 1 open'));
  expect(props.onSelect).toHaveBeenCalledWith('2026-12-15');

  await fireEvent.press(screen.getByLabelText('Saturday 2 January, no tasks'));
  expect(props.onSelect).toHaveBeenCalledWith('2027-01-02');
});

it('moves between months and jumps back to today', async () => {
  const props = setup();
  await render(<MonthCalendar {...props} />);

  await fireEvent.press(screen.getByLabelText('Next month'));
  expect(props.onMonthChange).toHaveBeenLastCalledWith({ year: 2027, month: 1 });

  await fireEvent.press(screen.getByLabelText('Previous month'));
  expect(props.onMonthChange).toHaveBeenLastCalledWith({ year: 2026, month: 11 });

  await fireEvent.press(screen.getByText('Today'));
  expect(props.onToday).toHaveBeenCalled();
});
