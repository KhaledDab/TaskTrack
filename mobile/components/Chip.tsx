import { Pressable, Text, View } from 'react-native';

import { createStyles, useTheme } from '@/theme';

type Props = {
  label: string;
  selected?: boolean;
  /** Marker color (an area color): shown as a dot, and as the border when selected. */
  dotColor?: string;
  /** Background when selected (an area's soft color). Defaults to the accent's soft color. */
  selectedBackground?: string;
  accessibilityLabel?: string;
  onPress: () => void;
};

/** Selectable pill for filters, pickers and quick-add preview chips. */
export function Chip({ label, selected = false, dotColor, selectedBackground, accessibilityLabel, onPress }: Props) {
  const s = useStyles();
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6 }}
      style={({ pressed }) => [
        s.chip,
        selected && {
          backgroundColor: selectedBackground ?? t.colors.accentSoft,
          borderColor: dotColor ?? t.colors.accent,
        },
        pressed && s.pressed,
      ]}
    >
      {dotColor && <View style={[s.dot, { backgroundColor: dotColor }]} />}
      <Text style={[s.label, selected && s.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs + t.spacing.xxs,
    minHeight: 32,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  pressed: { opacity: 0.7 },
  dot: { width: 8, height: 8, borderRadius: t.radius.pill },
  label: { ...t.type.meta, color: t.colors.text },
  selectedLabel: { fontWeight: '600' },
}));
