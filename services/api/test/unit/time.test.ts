import { describe, expect, it } from 'vitest';
import { dailyPeriodKey, startOfUtcDay, weeklyPeriodKey } from '../../src/lib/time.js';

describe('period keys', () => {
  it('formats the daily key as YYYY-MM-DD in UTC', () => {
    expect(dailyPeriodKey(new Date('2026-12-16T23:59:00Z'))).toBe('2026-12-16');
    expect(dailyPeriodKey(new Date('2026-12-17T00:01:00Z'))).toBe('2026-12-17');
  });

  it('follows ISO weeks (Monday start)', () => {
    expect(weeklyPeriodKey(new Date('2024-01-01T12:00:00Z'))).toBe('2024-W01');
    // Classic edge: 1 Jan 2023 (Sunday) belongs to the last week of 2022.
    expect(weeklyPeriodKey(new Date('2023-01-01T12:00:00Z'))).toBe('2022-W52');
    // Same week for Monday and Sunday, next Monday is a new week.
    const monday = weeklyPeriodKey(new Date('2026-03-02T08:00:00Z'));
    expect(weeklyPeriodKey(new Date('2026-03-08T23:00:00Z'))).toBe(monday);
    expect(weeklyPeriodKey(new Date('2026-03-09T00:30:00Z'))).not.toBe(monday);
  });

  it('starts the UTC day at midnight', () => {
    expect(startOfUtcDay(new Date('2026-12-16T18:42:10Z')).toISOString()).toBe('2026-12-16T00:00:00.000Z');
  });
});
