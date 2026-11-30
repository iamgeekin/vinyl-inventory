const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long ago something was, in the words of a list: "just now", "yesterday", "3 weeks ago", or the date once it is old. */
export function ago(then: number, now = Date.now()): string {
  const elapsed = Math.max(0, now - then);
  const n = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'} ago`;
  // Whole calendar days, so that last night counts as yesterday.
  const days = Math.round((startOfDay(now) - startOfDay(then)) / DAY);
  if (elapsed < MINUTE) return 'just now';
  if (elapsed < HOUR) return n(Math.floor(elapsed / MINUTE), 'minute');
  if (elapsed < 12 * HOUR || days <= 0) return n(Math.floor(elapsed / HOUR), 'hour');
  if (days === 1) return 'yesterday';
  if (days < 7) return n(days, 'day');
  if (days < 30) return n(Math.floor(days / 7), 'week');
  return `on ${new Date(then).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: now - then > 300 * DAY ? 'numeric' : undefined })}`;
}

const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);
