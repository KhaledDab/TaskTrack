import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';

import { useProjectActions } from '@/api/actions';
import { useCreateProject, useProjects } from '@/api/hooks';
import { AreaPicker } from '@/components/AreaPicker';
import { TaskListSkeleton } from '@/components/Skeleton';
import { EmptyState, ErrorState } from '@/components/States';
import { AREA_LABEL, createStyles, useTheme } from '@/theme';
import type { Area } from '@/types/api';

export default function ProjectsScreen() {
  const s = useStyles();
  const t = useTheme();
  const projects = useProjects();
  const createProject = useCreateProject();
  const actions = useProjectActions();
  const [name, setName] = useState('');
  const [area, setArea] = useState<Area>('projects');

  const add = () => {
    if (!name.trim()) return;
    createProject.mutate({ name: name.trim(), area }, { onSuccess: () => setName('') });
  };

  return (
    <FlatList
      data={projects.data ?? []}
      keyExtractor={(project) => String(project.id)}
      contentContainerStyle={s.content}
      ListHeaderComponent={
        <View style={s.form}>
          <TextInput
            style={s.input}
            value={name}
            onChangeText={setName}
            onSubmitEditing={add}
            placeholder="New project name"
            placeholderTextColor={t.colors.textSubtle}
            accessibilityLabel="New project name"
          />
          <AreaPicker value={area} onChange={setArea} />
          <Pressable
            accessibilityRole="button"
            onPress={add}
            disabled={!name.trim() || createProject.isPending}
            style={[s.button, !name.trim() && s.disabled]}
          >
            <Text style={s.buttonText}>Create project</Text>
          </Pressable>
          {createProject.error && <Text style={s.error}>{createProject.error.message}</Text>}
          {projects.isLoading && <TaskListSkeleton rows={3} />}
          {projects.error && (
            <ErrorState message={projects.error.message} onRetry={() => void projects.refetch()} />
          )}
        </View>
      }
      renderItem={({ item, index }) => (
        <View style={[s.row, index === 0 && s.first, index === (projects.data?.length ?? 0) - 1 && s.last]}>
          <View style={[s.dot, { backgroundColor: t.areas[item.area].color }]} />
          <View style={s.body}>
            <Text style={s.name}>{item.name}</Text>
            <Text style={s.muted}>
              {AREA_LABEL[item.area]} · {item.open_task_count} open
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Archive ${item.name}`} onPress={() => actions.archive(item)} style={s.action}>
            <Text style={s.actionText}>Archive</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${item.name}`} onPress={() => actions.remove(item)} style={s.action}>
            <Text style={[s.actionText, s.danger]}>Delete</Text>
          </Pressable>
        </View>
      )}
      ListEmptyComponent={
        projects.data ? (
          <EmptyState title="No projects yet." hint="Group related tasks, e.g. “Algorithms course” or “Thesis”." />
        ) : undefined
      }
    />
  );
}

const useStyles = createStyles((t) => ({
  content: {
    width: '100%',
    maxWidth: t.layout.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.xxl * 3,
  },
  form: { gap: t.spacing.md, paddingVertical: t.spacing.lg },
  input: {
    ...t.type.body,
    minHeight: t.layout.minTouch + t.spacing.xs,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    color: t.colors.text,
  },
  button: {
    minHeight: t.layout.minTouch,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  disabled: { opacity: 0.4 },
  buttonText: { ...t.type.bodyStrong, color: t.colors.onAccent },
  error: { ...t.type.meta, color: t.colors.danger },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingStart: t.spacing.lg,
    paddingEnd: t.spacing.xs,
    paddingVertical: t.spacing.sm,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
  first: { borderTopWidth: 0, borderTopStartRadius: t.radius.lg, borderTopEndRadius: t.radius.lg },
  last: { borderBottomStartRadius: t.radius.lg, borderBottomEndRadius: t.radius.lg },
  dot: { width: 10, height: 10, borderRadius: t.radius.pill },
  body: { flex: 1, gap: t.spacing.xxs },
  name: { ...t.type.body, color: t.colors.text },
  muted: { ...t.type.meta, color: t.colors.textMuted },
  action: { minHeight: t.layout.minTouch, paddingHorizontal: t.spacing.sm, justifyContent: 'center' },
  actionText: { ...t.type.meta, fontWeight: '600', color: t.colors.accent },
  danger: { color: t.colors.danger },
}));
