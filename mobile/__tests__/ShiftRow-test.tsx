import { fireEvent, render, screen } from '@testing-library/react-native';

import { ShiftRow } from '@/components/ShiftRow';
import { makeShift } from '@/test-utils';

const before = new Date('2026-12-07T19:30:00Z');

it('shows the hours, length and note, and opens on tap', async () => {
  const shift = makeShift({ note: 'المطعم' });
  const onPress = jest.fn();
  await render(<ShiftRow shift={shift} now={before} onPress={onPress} onDelete={jest.fn()} />);

  expect(screen.getByText('08:00–16:00')).toBeTruthy();
  expect(screen.getByText('8h')).toBeTruthy();
  expect(screen.getByText('المطعم')).toBeTruthy();
  expect(screen.queryByText('Now')).toBeNull();

  await fireEvent.press(screen.getByText('08:00–16:00'));
  expect(onPress).toHaveBeenCalledWith(shift);
});

it('marks a shift in progress and describes an overnight shift for screen readers', async () => {
  const night = makeShift({ starts_at: '2026-12-08T20:00:00Z', ends_at: '2026-12-09T04:00:00Z' });
  await render(
    <ShiftRow shift={night} now={new Date('2026-12-08T22:00:00Z')} onPress={jest.fn()} onDelete={jest.fn()} />,
  );
  expect(screen.getByText('Now')).toBeTruthy();
  expect(screen.getByLabelText('Shift 22:00 to 06:00, ending the next day, 8 hours, now')).toBeTruthy();
});

it('offers delete as a screen-reader action', async () => {
  const shift = makeShift();
  const onDelete = jest.fn();
  await render(<ShiftRow shift={shift} now={before} onPress={jest.fn()} onDelete={onDelete} />);

  await fireEvent(screen.getByRole('button'), 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
  expect(onDelete).toHaveBeenCalledWith(shift);
});
