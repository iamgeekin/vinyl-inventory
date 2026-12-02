import type { Wanter } from './wanted';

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

/** Names in a sentence: "Marcus", "Marcus and Dana", "Marcus, Dana and Sam", "Marcus, Dana and 2 more". */
export function nameList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length <= 3) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}

/**
 * What a record says of the friends who want it. Those who would take this one are one line;
 * those who are after a different pressing of the album are another, and are said more quietly.
 * `what` names it where "this" would be unclear, as under a song.
 */
export function wantedLines(wanters: readonly Wanter[], what = 'this'): { text: string; other: boolean }[] {
  const line = (fit: (w: Wanter) => boolean, ending: string, other: boolean) => {
    const names = wanters.filter(fit).map((w) => w.friend.name);
    return names.length ? [{ text: `${nameList(names)} ${names.length === 1 ? 'wants' : 'want'} ${ending}`, other }] : [];
  };
  return [...line((w) => w.fit !== 'other', what, false), ...line((w) => w.fit === 'other', 'another pressing', true)];
}
