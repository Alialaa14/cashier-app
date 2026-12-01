type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const bag = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: Number(bag.hour),
    minute: Number(bag.minute),
    second: Number(bag.second),
  };
}

function offsetMs(date: Date, timeZone: string): number {
  const parts = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - date.getTime();
}

function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const guess = new Date(
    Date.UTC(year, month - 1, day, hour, minute, second),
  );
  const corrected = new Date(guess.getTime() - offsetMs(guess, timeZone));
  return new Date(guess.getTime() - offsetMs(corrected, timeZone));
}

function nextCalendarDay(year: number, month: number, day: number) {
  const next = new Date(Date.UTC(year, month - 1, day));
  next.setUTCDate(next.getUTCDate() + 1);
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

/** Get start (inclusive) and end (exclusive) of "today" in the given timezone, as UTC Dates. */
export function getTodayRange(
  now: Date,
  timeZone = 'Africa/Cairo',
): { start: Date; end: Date } {
  const parts = getZonedParts(now, timeZone);
  const start = zonedTimeToUtc(
    parts.year,
    parts.month,
    parts.day,
    0,
    0,
    0,
    timeZone,
  );
  const next = nextCalendarDay(parts.year, parts.month, parts.day);
  const end = zonedTimeToUtc(next.year, next.month, next.day, 0, 0, 0, timeZone);
  return { start, end };
}

function parseIsoDay(dayStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayStr);
  if (!match) throw new Error(`Invalid date format: ${dayStr}, expected YYYY-MM-DD`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${dayStr}`);
  }
  return { year, month, day };
}

export function cairoDateKey(iso: string, timeZone = 'Africa/Cairo'): string {
  const parts = getZonedParts(new Date(iso), timeZone);
  const month = String(parts.month).padStart(2, '0');
  const day = String(parts.day).padStart(2, '0');
  return `${parts.year}-${month}-${day}`;
}

/**
 * Convert optional from/to YYYY-MM-DD strings (in Cairo timezone) to a UTC
 * date range [start, end). When omitted, both default to today's Cairo date.
 */
export function getCairoDateRange(
  fromDay?: string,
  toDay?: string,
  timeZone = 'Africa/Cairo',
): { start: Date; end: Date; from: string; to: string } {
  const todayKey = cairoDateKey(new Date().toISOString(), timeZone);
  const rawFrom = fromDay || todayKey;
  const rawTo = toDay || rawFrom;
  const from = rawFrom <= rawTo ? rawFrom : rawTo;
  const to = rawFrom <= rawTo ? rawTo : rawFrom;

  const fromParts = parseIsoDay(from);
  const toParts = parseIsoDay(to);
  const start = zonedTimeToUtc(
    fromParts.year,
    fromParts.month,
    fromParts.day,
    0,
    0,
    0,
    timeZone,
  );
  const nextAfterTo = nextCalendarDay(toParts.year, toParts.month, toParts.day);
  const end = zonedTimeToUtc(
    nextAfterTo.year,
    nextAfterTo.month,
    nextAfterTo.day,
    0,
    0,
    0,
    timeZone,
  );
  return { start, end, from, to };
}
