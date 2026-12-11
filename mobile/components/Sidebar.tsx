import { Link, useGlobalSearchParams, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useProjects, useTasks } from '@/api/hooks';
import { parseFilter } from '@/lib/tasks';
import { AREA_LABEL, createStyles, useTheme } from '@/theme';
import { AREAS } from '@/types/api';

/** Wide-screen navigation: views, areas and projects. Filters are URL params on the home screen. */
export function Sidebar() {
  const s = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const filter = parseFilter(useGlobalSearchParams<{ area?: string; project?: string }>());
  const tasks = useTasks();
  const projects = useProjects();
  const onHome = pathname === '/';
  const open = (tasks.data ?? []).filter((task) => task.status === 'todo');

  return (
    <ScrollView style={s.sidebar} contentContainerStyle={[s.content, { paddingTop: insets.top + t.spacing.xl }]}>
      <Text style={s.brand}>Task Track</Text>

      <Item href="/" label="Today" active={onHome && !filter.area && !filter.projectId} />
      <Item href="/calendar" label="Calendar" active={pathname === '/calendar'} />
      <Item href="/shifts" label="Shifts" active={pathname === '/shifts'} />
      <Item href="/projects" label="Manage projects" active={pathname === '/projects'} />

      <Text style={s.heading}>Areas</Text>
      {AREAS.map((area) => (
        <Item
          key={area}
          href={{ pathname: '/', params: { area } }}
          label={AREA_LABEL[area]}
          dot={t.areas[area].color}
          count={open.filter((task) => task.area === area).length}
          active={onHome && filter.area === area}
        />
      ))}

      {(projects.data ?? []).length > 0 && <Text style={s.heading}>Projects</Text>}
      {(projects.data ?? []).map((project) => (
        <Item
          key={project.id}
          href={{ pathname: '/', params: { project: String(project.id) } }}
          label={project.name}
          dot={t.areas[project.area].color}
          count={project.open_task_count}
          active={onHome && filter.projectId === project.id}
        />
      ))}
    </ScrollView>
  );
}

type ItemProps = { href: Href; label: string; active: boolean; dot?: string; count?: number };

function Item({ href, label, active, dot, count }: ItemProps) {
  const s = useStyles();
  // Link asChild merges styles by spreading objects, so the child needs one flat style object
  // (an array or a style function is mangled on web); hover is tracked in state instead.
  const [hovered, setHovered] = useState(false);
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityState={{ selected: active }}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={StyleSheet.flatten([s.item, hovered && s.hovered, active && s.active])}
      >
        {dot && <View style={[s.dot, { backgroundColor: dot }]} />}
        <Text style={[s.label, active && s.labelActive]} numberOfLines={1}>
          {label}
        </Text>
        {!!count && <Text style={s.count}>{count}</Text>}
      </Pressable>
    </Link>
  );
}

const useStyles = createStyles((t) => ({
  sidebar: {
    width: t.layout.sidebarWidth,
    flexGrow: 0,
    borderEndWidth: 1,
    borderEndColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  content: { paddingHorizontal: t.spacing.md, paddingBottom: t.spacing.xl, gap: t.spacing.xxs },
  brand: { ...t.type.heading, color: t.colors.text, paddingHorizontal: t.spacing.md, marginBottom: t.spacing.lg },
  heading: {
    ...t.type.section,
    color: t.colors.textMuted,
    paddingHorizontal: t.spacing.md,
    marginTop: t.spacing.xl,
    marginBottom: t.spacing.xs,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    minHeight: t.layout.minTouch,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
  },
  hovered: { backgroundColor: t.colors.surfaceMuted },
  active: { backgroundColor: t.colors.accentSoft },
  dot: { width: 8, height: 8, borderRadius: t.radius.pill },
  label: { ...t.type.meta, flex: 1, color: t.colors.text },
  labelActive: { fontWeight: '600', color: t.colors.accent },
  count: { ...t.type.caption, color: t.colors.textMuted },
}));
