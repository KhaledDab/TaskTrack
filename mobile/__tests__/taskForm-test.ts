import { formToUpdate, taskToForm, type TaskForm } from '@/lib/taskForm';
import { makeTask } from '@/test-utils';

const base: TaskForm = {
  title: 'Prepare lesson',
  notes: '',
  area: 'tutoring',
  priority: 'medium',
  projectId: null,
  dueDate: '',
  dueTime: '',
};

describe('taskToForm', () => {
  it('shows the deadline in Jerusalem time and hides the end-of-day time', () => {
    expect(taskToForm(makeTask({ due_at: '2026-12-11T12:00:00Z' }))).toMatchObject({
      dueDate: '2026-12-11',
      dueTime: '14:00',
    });
    expect(taskToForm(makeTask({ due_at: '2026-12-11T21:59:00Z' }))).toMatchObject({
      dueDate: '2026-12-11',
      dueTime: '',
    });
  });

  it('handles missing deadline and notes', () => {
    expect(taskToForm(makeTask())).toMatchObject({ dueDate: '', dueTime: '', notes: '' });
  });
});

describe('formToUpdate', () => {
  it('builds an update with a UTC deadline', () => {
    const result = formToUpdate({ ...base, title: '  שיעור  ', dueDate: '2026-12-11', dueTime: '14:00' });
    expect(result).toEqual({
      ok: true,
      update: {
        title: 'שיעור',
        notes: null,
        area: 'tutoring',
        priority: 'medium',
        project_id: null,
        due_at: '2026-12-11T12:00:00.000Z',
      },
    });
  });

  it('clears the deadline when the date is empty', () => {
    const result = formToUpdate(base);
    expect(result.ok && result.update.due_at).toBeNull();
  });

  it.each([
    [{ title: '  ' }, 'Title is required'],
    [{ dueDate: '2026-02-30' }, 'Use date YYYY-MM-DD and time HH:MM'],
    [{ dueDate: '2026-12-11', dueTime: '7pm' }, 'Use date YYYY-MM-DD and time HH:MM'],
    [{ dueTime: '10:00' }, 'Add a date for the time'],
  ])('rejects %p', (overrides, error) => {
    expect(formToUpdate({ ...base, ...overrides })).toEqual({ ok: false, error });
  });
});
