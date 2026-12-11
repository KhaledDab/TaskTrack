import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { TaskRow } from '@/components/TaskRow';
import { makeTask } from '@/test-utils';

const now = new Date('2026-12-07T08:00:00Z'); // 10:00 in Jerusalem

afterEach(() => jest.useRealTimers());

it('shows title, project and a relative deadline, and opens on tap', async () => {
  const task = makeTask({ title: 'Read chapter 3', due_at: '2026-12-07T10:00:00Z' });
  const onPress = jest.fn();
  await render(<TaskRow task={task} projectName="Algorithms" now={now} onToggle={jest.fn()} onPress={onPress} />);

  expect(screen.getByText('Algorithms')).toBeTruthy();
  expect(screen.getByText('in 2h')).toBeTruthy();
  expect(screen.getByText('30m')).toBeTruthy();

  await fireEvent.press(screen.getByText('Read chapter 3'));
  expect(onPress).toHaveBeenCalledWith(task);
});

it('completes after the check animation, not instantly', async () => {
  jest.useFakeTimers();
  const task = makeTask({ title: 'Pay rent' });
  const onToggle = jest.fn();
  await render(<TaskRow task={task} now={now} onToggle={onToggle} onPress={jest.fn()} />);

  await fireEvent.press(screen.getByRole('checkbox'));
  expect(screen.getByRole('checkbox').props.accessibilityState).toMatchObject({ checked: true });
  expect(onToggle).not.toHaveBeenCalled();

  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(onToggle).toHaveBeenCalledTimes(1);
  expect(onToggle).toHaveBeenCalledWith(task);
});

it('reopens a done task immediately', async () => {
  const task = makeTask({ status: 'done' });
  const onToggle = jest.fn();
  await render(<TaskRow task={task} now={now} onToggle={onToggle} onPress={jest.fn()} />);

  expect(screen.getByRole('checkbox').props.accessibilityState).toMatchObject({ checked: true });
  await fireEvent.press(screen.getByRole('checkbox'));
  expect(onToggle).toHaveBeenCalledWith(task);
});

it('marks high priority with an edge and in the label, never with "!!" text', async () => {
  await render(
    <TaskRow
      task={makeTask({
        title: 'Pay rent',
        area: 'personal',
        priority: 'high',
        due_at: '2026-12-06T08:00:00Z',
        estimated_minutes: 90,
      })}
      now={now}
      onToggle={jest.fn()}
      onPress={jest.fn()}
    />,
  );
  expect(screen.getByText('Pay rent')).toBeTruthy();
  expect(screen.getByText('Personal')).toBeTruthy();
  expect(screen.getByText('1h 30m')).toBeTruthy();
  expect(screen.getByTestId('priority-high')).toBeTruthy();
  expect(screen.getByLabelText('Pay rent, Personal, overdue, Yesterday 10:00, takes about 1 hour 30 minutes, high priority')).toBeTruthy();
});

it('offers complete and delete as screen-reader actions', async () => {
  jest.useFakeTimers();
  const task = makeTask({ title: 'Grade quizzes' });
  const onToggle = jest.fn();
  const onDelete = jest.fn();
  await render(<TaskRow task={task} now={now} onToggle={onToggle} onPress={jest.fn()} onDelete={onDelete} />);
  const body = screen.getByRole('button', { name: /Grade quizzes/ });

  await fireEvent(body, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
  expect(onDelete).toHaveBeenCalledWith(task);

  await fireEvent(body, 'accessibilityAction', { nativeEvent: { actionName: 'toggle' } });
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(onToggle).toHaveBeenCalledWith(task);
});

it('keeps an unsaved (optimistic) row inert', async () => {
  const task = makeTask({ id: -1, title: 'Saving…' });
  const onToggle = jest.fn();
  const onPress = jest.fn();
  await render(<TaskRow task={task} now={now} onToggle={onToggle} onPress={onPress} onDelete={jest.fn()} />);

  await fireEvent.press(screen.getByRole('checkbox'));
  await fireEvent.press(screen.getByText('Saving…'));

  expect(onToggle).not.toHaveBeenCalled();
  expect(onPress).not.toHaveBeenCalled();
  expect(screen.getByRole('checkbox').props.accessibilityState).toMatchObject({ disabled: true });
});

it('shows the row as open again if the task comes back as todo', async () => {
  jest.useFakeTimers();
  const task = makeTask({ title: 'Grade quizzes' });
  const props = { now, onToggle: jest.fn(), onPress: jest.fn() };
  const view = await render(<TaskRow task={task} {...props} />);

  await fireEvent.press(screen.getByRole('checkbox'));
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  await view.rerender(<TaskRow task={{ ...task, status: 'done' }} {...props} />);
  await view.rerender(<TaskRow task={{ ...task, status: 'todo' }} {...props} />);

  expect(screen.getByRole('checkbox').props.accessibilityState).toMatchObject({ checked: false });
});
