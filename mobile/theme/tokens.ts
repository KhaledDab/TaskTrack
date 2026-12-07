// Design tokens. The only place raw colors and sizes live. See .claude/skills/ui-design.
import type { TextStyle } from 'react-native';

import type { Area, Priority } from '@/types/api';

export type Scheme = 'light' | 'dark';

export type Palette = {
  bg: string; // screen background
  surface: string; // cards, rows, inputs, bars
  surfaceMuted: string; // skeletons, subtle fills, progress track
  text: string;
  textMuted: string; // metadata, secondary text (AA on bg and surface)
  textSubtle: string; // placeholders only
  border: string;
  accent: string; // primary actions and selection
  accentSoft: string;
  onAccent: string; // text and icons on accent
  danger: string; // overdue, errors, destructive actions (soft, not alarming)
  dangerSoft: string;
  success: string; // completion
  successSoft: string;
  priorityHigh: string; // priority edge marker
  inverseSurface: string; // toast
  onInverse: string;
  inverseAccent: string; // toast action
  scrim: string; // swipe backgrounds overlay text
};

export const palettes: Record<Scheme, Palette> = {
  light: {
    bg: '#F7F7F5',
    surface: '#FFFFFF',
    surfaceMuted: '#EFEEEA',
    text: '#1C1D21',
    textMuted: '#62656C',
    textSubtle: '#9A9DA3',
    border: '#E6E5E1',
    accent: '#4360DB',
    accentSoft: '#ECEFFD',
    onAccent: '#FFFFFF',
    danger: '#BD3F36',
    dangerSoft: '#FBECEA',
    success: '#1D7550',
    successSoft: '#E4F4EC',
    priorityHigh: '#D9692B',
    inverseSurface: '#2A2B30',
    onInverse: '#F4F4F5',
    inverseAccent: '#AFC0FF',
    scrim: '#1C1D21',
  },
  dark: {
    bg: '#141518',
    surface: '#1D1E22',
    surfaceMuted: '#2A2B30',
    text: '#ECECEE',
    textMuted: '#A1A4AB',
    textSubtle: '#6E7178',
    border: '#2E2F35',
    accent: '#8299F7',
    accentSoft: '#252C48',
    onAccent: '#10121C',
    danger: '#F2857B',
    dangerSoft: '#3B2326',
    success: '#55C994',
    successSoft: '#1B3529',
    priorityHigh: '#F0965F',
    inverseSurface: '#ECECEE',
    onInverse: '#1C1D21',
    inverseAccent: '#3550C8',
    scrim: '#ECECEE',
  },
};

/** Per-area marker color and soft background (selected chips), per scheme. */
export const areaPalettes: Record<Scheme, Record<Area, { color: string; soft: string }>> = {
  light: {
    study: { color: '#4F7FE0', soft: '#E9F0FC' },
    work: { color: '#C98A1B', soft: '#FBF2E0' },
    tutoring: { color: '#8E5FD6', soft: '#F2ECFB' },
    projects: { color: '#1E9A80', soft: '#E3F4EF' },
    personal: { color: '#D2557E', soft: '#FBEAF0' },
  },
  dark: {
    study: { color: '#7FA4F0', soft: '#1F2A40' },
    work: { color: '#E2AE4F', soft: '#3A2F1A' },
    tutoring: { color: '#B394EC', soft: '#2E2540' },
    projects: { color: '#4FC7A9', soft: '#173530' },
    personal: { color: '#EC8AAB', soft: '#3D2230' },
  },
};

export const AREA_LABEL: Record<Area, string> = {
  study: 'Study',
  work: 'Work',
  tutoring: 'Tutoring',
  projects: 'Projects',
  personal: 'Personal',
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 6, md: 10, lg: 14, pill: 999 } as const;

export const type = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  section: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  meta: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
} satisfies Record<string, TextStyle>;

export const shadow: Record<Scheme, { floating: string }> = {
  light: { floating: '0px 6px 20px rgba(20, 20, 30, 0.16)' },
  dark: { floating: '0px 6px 20px rgba(0, 0, 0, 0.5)' },
};

export const motion = {
  fast: 150,
  normal: 200,
  slow: 250,
  completeDelay: 600, // how long a checked task stays before fading out
  toastDuration: 5000,
  previewDebounce: 700, // quick-add live parse
} as const;

export const layout = {
  contentMaxWidth: 720,
  wideBreakpoint: 900,
  sidebarWidth: 260,
  minTouch: 44,
  swipeThreshold: 96,
} as const;
