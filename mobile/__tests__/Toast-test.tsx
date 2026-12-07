import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { useToast, type ToastOptions } from '@/components/Toast';
import { createWrapper } from '@/test-utils';

afterEach(() => jest.useRealTimers());

function Trigger({ options }: { options: ToastOptions[] }) {
  const toast = useToast();
  return (
    <>
      {options.map((o, i) => (
        <Pressable key={i} onPress={() => toast.show(o)}>
          <Text>{`show ${i}`}</Text>
        </Pressable>
      ))}
    </>
  );
}

async function setup(options: ToastOptions[]) {
  const { Wrapper } = createWrapper();
  await render(<Trigger options={options} />, { wrapper: Wrapper });
}

it('runs the action on Undo and does not dismiss', async () => {
  const onAction = jest.fn();
  const onDismiss = jest.fn();
  await setup([{ message: 'Deleted', actionLabel: 'Undo', onAction, onDismiss }]);

  await fireEvent.press(screen.getByText('show 0'));
  expect(screen.getByText('Deleted')).toBeTruthy();
  await fireEvent.press(screen.getByText('Undo'));

  expect(onAction).toHaveBeenCalledTimes(1);
  expect(onDismiss).not.toHaveBeenCalled();
  expect(screen.queryByText('Deleted')).toBeNull();
});

it('dismisses after its duration', async () => {
  jest.useFakeTimers();
  const onDismiss = jest.fn();
  await setup([{ message: 'Added', durationMs: 3000, onDismiss }]);

  await fireEvent.press(screen.getByText('show 0'));
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });

  expect(onDismiss).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Added')).toBeNull();
});

it('a new toast dismisses the current one', async () => {
  const first = jest.fn();
  await setup([{ message: 'First', onDismiss: first }, { message: 'Second' }]);

  await fireEvent.press(screen.getByText('show 0'));
  await fireEvent.press(screen.getByText('show 1'));

  expect(first).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('First')).toBeNull();
  expect(screen.getByText('Second')).toBeTruthy();
});
