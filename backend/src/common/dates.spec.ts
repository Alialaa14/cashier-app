import { getCairoDateRange, getTodayRange } from './dates.js';

describe('date utilities (Africa/Cairo)', () => {
  it('computes UTC boundaries around 23:59 and 00:00 Cairo winter time (UTC+2)', () => {
    // 2026-01-15 22:00:00Z is 2026-01-16 00:00:00 in Cairo (UTC+2)
    const midnightCairo = new Date('2026-01-15T22:00:00.000Z');
    const rangeAtMidnight = getTodayRange(midnightCairo, 'Africa/Cairo');
    expect(rangeAtMidnight.start.toISOString()).toBe('2026-01-15T22:00:00.000Z');
    expect(rangeAtMidnight.end.toISOString()).toBe('2026-01-16T22:00:00.000Z');

    // 1 second earlier is still 2026-01-15 23:59:59 in Cairo
    const beforeMidnight = new Date('2026-01-15T21:59:59.000Z');
    const rangeBefore = getTodayRange(beforeMidnight, 'Africa/Cairo');
    expect(rangeBefore.start.toISOString()).toBe('2026-01-14T22:00:00.000Z');
    expect(rangeBefore.end.toISOString()).toBe('2026-01-15T22:00:00.000Z');
  });

  it('handles DST spring-forward and fall-back transitions accurately', () => {
    // Egypt DST springs forward on last Friday of April (2026-04-24 00:00 -> 01:00, 23h day)
    const springDay = new Date('2026-04-24T10:00:00.000Z');
    const springRange = getTodayRange(springDay, 'Africa/Cairo');
    expect(springRange.start.toISOString()).toBe('2026-04-23T22:00:00.000Z');
    expect(springRange.end.toISOString()).toBe('2026-04-24T21:00:00.000Z');

    // Egypt DST falls back on last Thursday end / Friday 00:00 of October (2026-10-30, 25h day)
    const fallRange = getCairoDateRange('2026-10-29', '2026-10-30', 'Africa/Cairo');
    expect(fallRange.start.toISOString()).toBe('2026-10-28T21:00:00.000Z');
    expect(fallRange.end.toISOString()).toBe('2026-10-30T22:00:00.000Z');
  });

  it('normalizes swapped from/to dates and rejects invalid format or calendar dates', () => {
    const range = getCairoDateRange('2026-02-10', '2026-02-01', 'Africa/Cairo');
    expect(range.from).toBe('2026-02-01');
    expect(range.to).toBe('2026-02-10');

    expect(() => getCairoDateRange('2026/02/01')).toThrow();
    expect(() => getCairoDateRange('2026-02-30')).toThrow();
  });
});
