import { areaPalettes, palettes, type Palette, type Scheme } from '@/theme/tokens';
import { AREAS } from '@/types/api';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum ratio]: 4.5 for text (WCAG AA), 3 for UI markers.
const PAIRS: [keyof Palette, keyof Palette, number][] = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['textMuted', 'bg', 4.5],
  ['textMuted', 'surface', 4.5],
  ['accent', 'surface', 4.5],
  ['onAccent', 'accent', 4.5],
  ['danger', 'surface', 4.5],
  ['danger', 'bg', 4.5],
  ['danger', 'dangerSoft', 4.5],
  ['success', 'surface', 4.5],
  ['success', 'successSoft', 4.5],
  ['onInverse', 'inverseSurface', 4.5],
  ['inverseAccent', 'inverseSurface', 4.5],
  ['priorityHigh', 'surface', 3],
];

describe.each(['light', 'dark'] as Scheme[])('%s palette', (scheme) => {
  const p = palettes[scheme];

  it.each(PAIRS)('%s on %s meets %d:1', (fg, bg, min) => {
    expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(min);
  });

  it.each(AREAS)('%s: text on soft background meets AA, marker is visible', (area) => {
    const { color, soft } = areaPalettes[scheme][area];
    expect(contrast(p.text, soft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color, p.surface)).toBeGreaterThanOrEqual(2.5);
  });
});
