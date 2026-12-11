/** Task duration estimates, in whole minutes. Limits match backend/app/schemas/task.py. */
export const DEFAULT_ESTIMATED_MINUTES = 30;
export const MIN_ESTIMATED_MINUTES = 1;
export const MAX_ESTIMATED_MINUTES = 24 * 60;

/** Quick choices offered on the quick-add chip and the edit screen. */
export const DURATION_PRESETS = [15, 30, 45, 60, 90, 120, 180] as const;

/** Short form for chips and rows: "45m", "1h", "1h 30m". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Spoken form for screen readers: "1 hour 30 minutes". */
export function describeDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const parts = [
    h > 0 && `${h} ${h === 1 ? 'hour' : 'hours'}`,
    m > 0 && `${m} ${m === 1 ? 'minute' : 'minutes'}`,
  ];
  return parts.filter(Boolean).join(' ');
}

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits, which Arabic keyboards type, as ASCII. */
function toAsciiDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf));
}

/** Minutes typed by the user, or null unless it is a whole number within the limits. */
export function parseMinutes(input: string): number | null {
  const value = toAsciiDigits(input.trim());
  if (!/^\d+$/.test(value)) return null;
  const minutes = Number(value);
  return minutes >= MIN_ESTIMATED_MINUTES && minutes <= MAX_ESTIMATED_MINUTES ? minutes : null;
}
