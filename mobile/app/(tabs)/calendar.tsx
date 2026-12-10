import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import { useTaskActions } from '@/api/actions';
import { useProjects, useTasks } from '@/api/hooks';
import { AreaPicker } from '@/components/AreaPicker';
import { MonthCalendar } from '@/components/MonthCalendar';
import { TaskListSkeleton } from '@/components/Skeleton';
import { EmptyState, ErrorState } from '@/components/States';
import { TaskRow } from '@/components/TaskRow';
import { dayLabel, tasksByDay, todayKey as getTodayKey } from '@/lib/calendar';
import { useCalendarSelection } from '@/lib/useCalendarSelection';
import { useNow } from '@/lib/useNow';
import { AREA_LABEL, createStyles } from '@/theme';
import type { Area, Task } from '@/types/api';

export default function CalendarScreen() {
  const s = useStyles();
  const now = useNow();
  const today = getTodayKey(now);
  const tasks = useTasks(); // the same cached list as Today; grouping is client-side
  const projects = useProjects();
  const actions = useTaskActions();
  const [area, setArea] = useState<Area | null>(null);
  const { selected, month, select, showMonth, goToToday } = useCalendarSelection(today);

  const visible = (tasks.data ?? []).filter((task) => !area || task.area === area);
  const byDay = tasksByDay(visible);
  const dayTasks = byDay.get(selected) ?? [];
  const projectNames = new Map((projects.data ?? []).map((p) => [p.id, p.name]));

  const openTask = (task: Task) => router.push({ pathname: '/task/[id]', params: { id: task.id } });

  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={tasks.isRefetching} onRefresh={() => void tasks.refetch()} />}
    >
      <View style={s.column}>
        <AreaPicker allowAll value={area} onChange={setArea} />

        <MonthCalendar
          month={month}
          byDay={byDay}
          todayKey={today}
          selectedKey={selected}
          now={now}
          onMonthChange={showMonth}
          onSelect={select}
          onToday={goToToday}
        />

        <Text style={s.dayTitle} accessibilityRole="header">
          {selected === today ? `Today · ${dayLabel(selected)}` : dayLabel(selected)}
        </Text>

        {tasks.isLoading && <TaskListSkeleton rows={3} />}
        {tasks.error && <ErrorState message={tasks.error.message} onRetry={() => void tasks.refetch()} />}
        {tasks.data && dayTasks.length === 0 && (
          <EmptyState
            title={area ? `No ${AREA_LABEL[area]} deadlines this day.` : 'No deadlines this day.'}
            hint="Add one from Today, e.g. “submit OS assignment Friday 14:00”"
          />
        )}
        {dayTasks.length > 0 && (
          <View style={s.card}>
            {dayTasks.map((task, i) => (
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
      </View>
    </ScrollView>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  content: { paddingTop: t.spacing.sm, paddingBottom: t.spacing.xxl * 2 },
  column: {
    width: '100%',
    maxWidth: t.layout.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: t.spacing.lg,
    gap: t.spacing.md,
  },
  dayTitle: { ...t.type.section, color: t.colors.textMuted, marginTop: t.spacing.sm, paddingHorizontal: t.spacing.xs },
  card: { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, overflow: 'hidden' },
  divider: { borderTopWidth: 1, borderTopColor: t.colors.border },
}));
