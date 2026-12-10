import { View, type ColorValue } from 'react-native';

import { createStyles } from '@/theme';

/** Small drawn tab icons (no icon font needed): a "today" ring, a calendar page, stacked "projects". */
export function TabIcon({ name, color }: { name: 'today' | 'calendar' | 'projects'; color: ColorValue }) {
  const s = useStyles();
  if (name === 'calendar') {
    return (
      <View style={[s.page, { borderColor: color }]}>
        <View style={[s.pageTop, { backgroundColor: color }]} />
        <View style={s.pageDots}>
          <View style={[s.pageDot, { backgroundColor: color }]} />
          <View style={[s.pageDot, { backgroundColor: color }]} />
        </View>
      </View>
    );
  }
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
  page: { width: 22, height: 21, borderWidth: 2, borderRadius: 4, overflow: 'hidden' },
  pageTop: { height: 5 },
  pageDots: { flexDirection: 'row', gap: 3, padding: 3 },
  pageDot: { width: 4, height: 4, borderRadius: 1 },
  stack: { width: 22, height: 22, justifyContent: 'center', gap: 3 },
  bar: { height: 4, borderRadius: 2, width: 22 },
  mid: { width: 17 },
  small: { width: 12 },
}));
