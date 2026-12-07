import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTaskActions } from '@/api/actions';
import { useProjects, useTasks } from '@/api/hooks';
import { AreaPicker } from '@/components/AreaPicker';
import { HomeHeader } from '@/components/HomeHeader';
import { QuickAdd } from '@/components/QuickAdd';
import { TaskListSkeleton } from '@/components/Skeleton';
import { EmptyState, ErrorState } from '@/components/States';
import { TaskRow } from '@/components/TaskRow';
import {
  COLLAPSED_BY_DEFAULT,
  daySummary,
  filterTasks,
  groupTasks,
  parseFilter,
  type SectionKey,
} from '@/lib/tasks';
import { AREA_LABEL, createStyles, useIsWide } from '@/theme';
import type { Area, Task } from '@/types/api';

/** Ticks every minute so "in 2h" and the greeting stay current. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function TodayScreen() {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const now = useNow();
  const filter = parseFilter(useLocalSearchParams<{ area?: string; project?: string }>());
  const tasks = useTasks(); // all tasks once; filtering is client-side and instant
  const projects = useProjects();
  const actions = useTaskActions();
  const [collapsed, setCollapsed] = useState(() => new Set<SectionKey>(COLLAPSED_BY_DEFAULT));

  const all = tasks.data ?? [];
  const sections = groupTasks(filterTasks(all, filter), now);
  const projectNames = new Map((projects.data ?? []).map((p) => [p.id, p.name]));
  const filteredProject = filter.projectId ? projectNames.get(filter.projectId) : undefined;

  const setArea = (area: Area | null) => router.setParams({ area: area ?? undefined, project: undefined });
  const toggleSection = (key: SectionKey) => {
    const next = new Set(collapsed);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setCollapsed(next);
  };
  const openTask = (task: Task) => router.push({ pathname: '/task/[id]', params: { id: task.id } });

  const filterName = filter.area ? AREA_LABEL[filter.area] : filteredProject;

  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      <ScrollView
        stickyHeaderIndices={[1]}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl refreshing={tasks.isRefetching} onRefresh={() => void tasks.refetch()} />
        }
      >
        <View style={s.column}>
          <HomeHeader now={now} summary={tasks.data ? daySummary(all, now) : null} />
        </View>

        <View style={s.sticky}>
          <View style={[s.column, s.stickyInner]}>
            <QuickAdd projects={projects.data ?? []} />
            {!wide && <AreaPicker allowAll value={filter.area} onChange={setArea} />}
            {filteredProject && (
              <Pressable accessibilityRole="button" onPress={() => router.setParams({ project: undefined })}>
                <Text style={s.filterNote}>
                  Showing {filteredProject} · <Text style={s.link}>Show all</Text>
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        <View style={s.column}>
          {tasks.isLoading && <TaskListSkeleton />}
          {tasks.error && (
            <ErrorState message={tasks.error.message} onRetry={() => void tasks.refetch()} />
          )}
          {tasks.data && sections.length === 0 && (
            <EmptyState title={filterName ? `Nothing in ${filterName} right now.` : 'Nothing on your plate.'} />
          )}

          {sections.map((section) => {
            const isCollapsed = section.collapsible && collapsed.has(section.key);
            const title = `${section.title}  ${section.data.length}`;
            return (
              <Fragment key={section.key}>
                {section.collapsible ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: !isCollapsed }}
                    accessibilityLabel={`${section.title}, ${section.data.length} tasks`}
                    onPress={() => toggleSection(section.key)}
                    style={s.sectionHeader}
                  >
                    <Text style={s.sectionTitle}>{title}</Text>
                    <Text style={s.chevron}>{isCollapsed ? '▸' : '▾'}</Text>
                  </Pressable>
                ) : (
                  <View style={s.sectionHeader}>
                    <Text
                      style={[s.sectionTitle, section.key === 'overdue' && s.overdueTitle]}
                      accessibilityRole="header"
                    >
                      {title}
                    </Text>
                  </View>
                )}
                {!isCollapsed && (
                  <View style={s.card}>
                    {section.data.map((task, i) => (
                      <View key={task.id} style={i > 0 && s.divider}>
                        <TaskRow
                          task={task}
                          now={now}
                          projectName={task.project_id ? projectNames.get(task.project_id) : undefined}
                          onToggle={(t) => (t.status === 'done' ? actions.reopen(t) : actions.complete(t))}
                          onPress={openTask}
                          onDelete={actions.remove}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </Fragment>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  content: { paddingBottom: t.spacing.xxl * 3 },
  column: {
    width: '100%',
    maxWidth: t.layout.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: t.spacing.lg,
  },
  sticky: { backgroundColor: t.colors.bg },
  stickyInner: { gap: t.spacing.sm, paddingVertical: t.spacing.sm },
  filterNote: { ...t.type.meta, color: t.colors.textMuted },
  link: { color: t.colors.accent, fontWeight: '600' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: t.layout.minTouch,
    paddingTop: t.spacing.md,
    paddingHorizontal: t.spacing.xs,
  },
  sectionTitle: { ...t.type.section, color: t.colors.textMuted },
  overdueTitle: { color: t.colors.danger },
  chevron: { ...t.type.meta, color: t.colors.textMuted },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    overflow: 'hidden',
  },
  divider: { borderTopWidth: 1, borderTopColor: t.colors.border },
}));
