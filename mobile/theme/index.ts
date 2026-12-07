import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useColorScheme, useWindowDimensions } from 'react-native';

import {
  areaPalettes,
  layout,
  motion,
  palettes,
  radius,
  shadow,
  spacing,
  type,
  type Scheme,
} from '@/theme/tokens';

export * from '@/theme/tokens';

export type Theme = {
  scheme: Scheme;
  colors: (typeof palettes)[Scheme];
  areas: (typeof areaPalettes)[Scheme];
  shadow: (typeof shadow)[Scheme];
  spacing: typeof spacing;
  radius: typeof radius;
  type: typeof type;
  motion: typeof motion;
  layout: typeof layout;
};

const themes: Record<Scheme, Theme> = {
  light: makeTheme('light'),
  dark: makeTheme('dark'),
};

function makeTheme(scheme: Scheme): Theme {
  return {
    scheme,
    colors: palettes[scheme],
    areas: areaPalettes[scheme],
    shadow: shadow[scheme],
    spacing,
    radius,
    type,
    motion,
    layout,
  };
}

/** Tokens for the device's light/dark setting. */
export function useTheme(): Theme {
  return themes[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/**
 * Builds a themed StyleSheet hook. Use at the bottom of a file:
 * `const useStyles = createStyles((t) => ({ row: { padding: t.spacing.lg } }))`.
 */
type Styles = Parameters<typeof StyleSheet.create>[0];

export function createStyles<S extends Styles>(factory: (t: Theme) => S & Styles) {
  const cache: Partial<Record<Scheme, Readonly<S>>> = {};
  return function useStyles(): Readonly<S> {
    const t = useTheme();
    return (cache[t.scheme] ??= StyleSheet.create(factory(t)));
  };
}

/** True when the screen is wide enough for the sidebar layout. */
export function useIsWide(): boolean {
  return useWindowDimensions().width >= layout.wideBreakpoint;
}

/** Follows the OS "reduce motion" setting; animations are skipped when true. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.())
      .then((value) => active && setReduced(Boolean(value)))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      sub?.remove();
    };
  }, []);
  return reduced;
}
