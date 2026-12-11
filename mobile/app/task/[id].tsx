import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useTaskActions } from '@/api/actions';
import { useProjects, useTask, useUpdateTask } from '@/api/hooks';
import { AreaPicker } from '@/components/AreaPicker';
import { Chip } from '@/components/Chip';
import { describeDuration, DURATION_PRESETS, formatDuration } from '@/lib/duration';
import { formToUpdate, taskToForm, type TaskForm } from '@/lib/taskForm';
import { ErrorState } from '@/components/States';
import { createStyles, PRIORITY_LABEL, useTheme } from '@/theme';
import { PRIORITIES, type Task } from '@/types/api';

export default function EditTaskScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const task = useTask(id);

  if (task.error) return <ErrorState message={task.error.message} onRetry={() => void task.refetch()} />;
  if (!task.data) return null;
  return <EditTaskForm key={task.data.id} task={task.data} />;
}

function EditTaskForm({ task }: { task: Task }) {
  const id = task.id;
  const s = useStyles();
  const t = useTheme();
  const projects = useProjects();
  const updateTask = useUpdateTask();
  const actions = useTaskActions();
  const [form, setForm] = useState<TaskForm>(() => taskToForm(task));
  const [formError, setFormError] = useState<string | null>(null);

  const set = <K extends keyof TaskForm>(key: K, value: TaskForm[K]) =>
    setForm({ ...form, [key]: value });

  const save = () => {
    const result = formToUpdate(form);
    if (!result.ok) return setFormError(result.error);
    setFormError(null);
    updateTask.mutate({ id, ...result.update }, { onSuccess: () => router.back() });
  };

  const remove = () => {
    actions.remove(task); // undo lives in the toast
    router.back();
  };
  const error = formError ?? updateTask.error?.message;

  return (
    <ScrollView contentContainerStyle={[s.pad, s.form]}>
      <Text style={s.label}>Title</Text>
      <TextInput
        style={s.input}
        value={form.title}
        onChangeText={(v) => set('title', v)}
        accessibilityLabel="Title"
      />

      <Text style={s.label}>Area</Text>
      <AreaPicker value={form.area} onChange={(v) => set('area', v)} />

      <Text style={s.label}>Priority</Text>
      <View style={s.row}>
        {PRIORITIES.map((p) => (
          <Chip
            key={p}
            label={PRIORITY_LABEL[p]}
            selected={form.priority === p}
            onPress={() => set('priority', p)}
          />
        ))}
      </View>

      <Text style={s.label}>Project</Text>
      <View style={[s.row, s.wrap]}>
        <Chip label="None" selected={form.projectId === null} onPress={() => set('projectId', null)} />
        {(projects.data ?? []).map((p) => (
          <Chip
            key={p.id}
            label={p.name}
            selected={form.projectId === p.id}
            onPress={() => set('projectId', p.id)}
          />
        ))}
      </View>

      <Text style={s.label}>Deadline (Jerusalem time)</Text>
      <View style={s.row}>
        <TextInput
          style={[s.input, s.flex]}
          value={form.dueDate}
          onChangeText={(v) => set('dueDate', v)}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={t.colors.textSubtle}
          accessibilityLabel="Due date"
        />
        <TextInput
          style={[s.input, s.flex]}
          value={form.dueTime}
          onChangeText={(v) => set('dueTime', v)}
          placeholder="HH:MM (optional)"
          placeholderTextColor={t.colors.textSubtle}
          accessibilityLabel="Due time"
        />
      </View>

      <Text style={s.label}>Time needed</Text>
      <View style={[s.row, s.wrap]}>
        {DURATION_PRESETS.map((minutes) => (
          <Chip
            key={minutes}
            label={formatDuration(minutes)}
            accessibilityLabel={describeDuration(minutes)}
            selected={form.estimatedMinutes.trim() === String(minutes)}
            onPress={() => set('estimatedMinutes', String(minutes))}
          />
        ))}
      </View>
      <TextInput
        style={s.input}
        value={form.estimatedMinutes}
        onChangeText={(v) => set('estimatedMinutes', v)}
        keyboardType="number-pad"
        placeholder="Minutes"
        placeholderTextColor={t.colors.textSubtle}
        accessibilityLabel="Time needed in minutes"
      />

      <Text style={s.label}>Notes</Text>
      <TextInput
        style={[s.input, s.notes]}
        value={form.notes}
        onChangeText={(v) => set('notes', v)}
        multiline
        accessibilityLabel="Notes"
      />

      {error && <Text style={s.error}>{error}</Text>}

      <Pressable accessibilityRole="button" onPress={save} style={s.button}>
        <Text style={s.buttonText}>Save</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={remove} style={s.deleteButton}>
        <Text style={s.deleteText}>Delete task</Text>
      </Pressable>
    </ScrollView>
  );
}

const useStyles = createStyles((t) => ({
  pad: { padding: t.spacing.lg },
  form: {
    gap: t.spacing.sm,
    paddingBottom: t.spacing.xxl,
    width: '100%',
    maxWidth: t.layout.contentMaxWidth,
    alignSelf: 'center',
  },
  label: { ...t.type.section, marginTop: t.spacing.md, color: t.colors.textMuted },
  input: {
    ...t.type.body,
    minHeight: t.layout.minTouch + t.spacing.xs,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    color: t.colors.text,
  },
  notes: { minHeight: 96, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: t.spacing.sm },
  wrap: { flexWrap: 'wrap' },
  flex: { flex: 1 },
  error: { ...t.type.meta, color: t.colors.danger },
  button: {
    marginTop: t.spacing.md,
    minHeight: t.layout.minTouch,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  buttonText: { ...t.type.bodyStrong, color: t.colors.onAccent },
  deleteButton: { minHeight: t.layout.minTouch, alignItems: 'center', justifyContent: 'center' },
  deleteText: { ...t.type.body, color: t.colors.danger },
}));
