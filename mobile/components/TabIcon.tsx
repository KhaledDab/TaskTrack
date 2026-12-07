import { View, type ColorValue } from 'react-native';

import { createStyles } from '@/theme';

/** Small drawn tab icons (no icon font needed): a sun-like "today" ring and stacked "projects". */
export function TabIcon({ name, color }: { name: 'today' | 'projects'; color: ColorValue }) {
  const s = useStyles();
  if (name === 'today') {
    return (
      <View style={[s.ring, { borderColor: color }]}>
        <View style={[s.core, { backgroundColor: color }]} />
      </View>
    );
  }
  return (
    <View style={s.stack}>
      <View style={[s.bar, { backgroundColor: color }]} />
      <View style={[s.bar, s.mid, { backgroundColor: color }]} />
      <View style={[s.bar, s.small, { backgroundColor: color }]} />
    </View>
  );
}

const useStyles = createStyles((t) => ({
  ring: {
    width: 22,
    height: 22,
    borderRadius: t.radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  core: { width: 8, height: 8, borderRadius: t.radius.pill },
  stack: { width: 22, height: 22, justifyContent: 'center', gap: 3 },
  bar: { height: 4, borderRadius: 2, width: 22 },
  mid: { width: 17 },
  small: { width: 12 },
}));
