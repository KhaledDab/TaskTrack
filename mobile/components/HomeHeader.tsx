import { Text, View } from 'react-native';

import { summaryText, type DaySummary } from '@/lib/tasks';
import { formatLongDate, greeting } from '@/lib/time';
import { createStyles } from '@/theme';

/** Greeting, date and today's progress. Encouraging, never alarming. */
export function HomeHeader({ now, summary }: { now: Date; summary: DaySummary | null }) {
  const s = useStyles();
  const progress = summary && summary.total > 0 ? summary.done / summary.total : 0;
  return (
    <View style={s.header}>
      <Text style={s.date}>{formatLongDate(now)}</Text>
      <Text style={s.greeting} accessibilityRole="header">
        {greeting(now)}
      </Text>
      {summary && (
        <View style={s.summary}>
          <Text style={s.summaryText}>{summaryText(summary)}</Text>
          {summary.total > 0 && (
            <View
              style={s.track}
              accessibilityRole="progressbar"
              accessibilityLabel={`${summary.done} of ${summary.total} done today`}
              accessibilityValue={{ min: 0, max: summary.total, now: summary.done }}
            >
              <View style={[s.fill, summary.cleared && s.fillCleared, { width: `${progress * 100}%` }]} />
            </View>
          )}
          {summary.cleared && <Text style={s.cheer}>You cleared your day. Nice work.</Text>}
        </View>
      )}
    </View>
  );
}

const useStyles = createStyles((t) => ({
  header: { gap: t.spacing.xs, paddingTop: t.spacing.xl, paddingBottom: t.spacing.md },
  date: { ...t.type.caption, color: t.colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6 },
  greeting: { ...t.type.title, color: t.colors.text },
  summary: { gap: t.spacing.sm, marginTop: t.spacing.xs },
  summaryText: { ...t.type.meta, color: t.colors.textMuted },
  track: {
    height: 6,
    maxWidth: 240,
    borderRadius: t.radius.pill,
    overflow: 'hidden',
    backgroundColor: t.colors.surfaceMuted,
  },
  fill: { height: '100%', borderRadius: t.radius.pill, backgroundColor: t.colors.accent },
  fillCleared: { backgroundColor: t.colors.success },
  cheer: { ...t.type.meta, color: t.colors.success, fontWeight: '600' },
}));
