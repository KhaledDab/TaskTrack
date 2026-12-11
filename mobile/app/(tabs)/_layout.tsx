import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';

import { Sidebar } from '@/components/Sidebar';
import { TabIcon } from '@/components/TabIcon';
import { createStyles, useIsWide, useTheme } from '@/theme';

/** Bottom tabs on phones; a sidebar instead of the tab bar on wide screens. */
export default function TabsLayout() {
  const s = useStyles();
  const t = useTheme();
  const wide = useIsWide();

  return (
    <View style={s.root}>
      {wide && <Sidebar />}
      <View style={s.main}>
        <Tabs
          {...(wide ? { tabBar: () => null } : {})}
          screenOptions={{
            tabBarActiveTintColor: t.colors.accent,
            tabBarInactiveTintColor: t.colors.textMuted,
            tabBarStyle: { backgroundColor: t.colors.surface, borderTopColor: t.colors.border },
            headerStyle: { backgroundColor: t.colors.bg },
            headerTintColor: t.colors.text,
            headerShadowVisible: false,
            sceneStyle: { backgroundColor: t.colors.bg },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: 'Today',
              headerShown: false,
              tabBarIcon: ({ color }) => <TabIcon name="today" color={color} />,
            }}
          />
          <Tabs.Screen
            name="calendar"
            options={{
              title: 'Calendar',
              tabBarIcon: ({ color }) => <TabIcon name="calendar" color={color} />,
            }}
          />
          <Tabs.Screen
            name="shifts"
            options={{
              title: 'Shifts',
              tabBarIcon: ({ color }) => <TabIcon name="shifts" color={color} />,
            }}
          />
          <Tabs.Screen
            name="projects"
            options={{
              title: 'Projects',
              tabBarIcon: ({ color }) => <TabIcon name="projects" color={color} />,
            }}
          />
        </Tabs>
      </View>
    </View>
  );
}

const useStyles = createStyles((t) => ({
  root: { flex: 1, flexDirection: 'row', backgroundColor: t.colors.bg },
  main: { flex: 1 },
}));
