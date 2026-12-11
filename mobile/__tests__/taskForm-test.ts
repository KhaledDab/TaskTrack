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
  estimatedMinutes: '30',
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

  it('shows the estimate as editable text', () => {
    expect(taskToForm(makeTask({ estimated_minutes: 90 })).estimatedMinutes).toBe('90');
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
        estimated_minutes: 30,
      },
    });
  });

  it('trims a typed estimate', () => {
    const result = formToUpdate({ ...base, estimatedMinutes: ' 75 ' });
    expect(result.ok && result.update.estimated_minutes).toBe(75);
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
    [{ estimatedMinutes: '' }, 'Time needed must be 1 to 1440 minutes'],
    [{ estimatedMinutes: '0' }, 'Time needed must be 1 to 1440 minutes'],
    [{ estimatedMinutes: '1441' }, 'Time needed must be 1 to 1440 minutes'],
    [{ estimatedMinutes: '1.5' }, 'Time needed must be 1 to 1440 minutes'],
  ])('rejects %p', (overrides, error) => {
    expect(formToUpdate({ ...base, ...overrides })).toEqual({ ok: false, error });
  });
});
