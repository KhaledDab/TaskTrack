import { ScrollView } from 'react-native';

import { Chip } from '@/components/Chip';
import { AREA_LABEL, createStyles, useTheme } from '@/theme';
import { AREAS, type Area } from '@/types/api';

type Props<AllowAll extends boolean> = {
  value: AllowAll extends true ? Area | null : Area;
  onChange: (area: AllowAll extends true ? Area | null : Area) => void;
  allowAll?: AllowAll;
};

export function AreaPicker<AllowAll extends boolean = false>({
  value,
  onChange,
  allowAll,
}: Props<AllowAll>) {
  const s = useStyles();
  const t = useTheme();
  const change = onChange as (area: Area | null) => void;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      {allowAll && <Chip label="All" selected={value === null} onPress={() => change(null)} />}
      {AREAS.map((area) => (
        <Chip
          key={area}
          label={AREA_LABEL[area]}
          dotColor={t.areas[area].color}
          selectedBackground={t.areas[area].soft}
          selected={value === area}
          onPress={() => change(area)}
        />
      ))}
    </ScrollView>
  );
}

const useStyles = createStyles((t) => ({ row: { gap: t.spacing.sm, paddingVertical: t.spacing.xs } }));
