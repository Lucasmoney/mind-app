/**
 * Calendar helpers for mission periods. Everything is UTC so a mission
 * generated at 23:59 and claimed at 00:01 behaves the same on every machine.
 */

export function dailyPeriodKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** ISO week key, e.g. 2026-W51. Matches @mind/core's endOfWeek parser. */
export function weeklyPeriodKey(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNumber = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNumber); // Thursday decides the week's year
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
