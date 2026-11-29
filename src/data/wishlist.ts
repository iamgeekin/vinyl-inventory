import { barcodeVariants, cleanBarcode } from '../lookup/barcode';
import { sameAlbum } from '../lookup/text';
import type { Candidate } from '../lookup/types';
import { formatMoney } from './stats';
import { PRIORITIES, type Grade, type Priority, type VinylRecord, type Wish } from './types';

/** A record on the wishlist: wanted, not owned. */
export type WishedRecord = VinylRecord & { wish: Wish };

export const PRIORITY_LABELS: Record<Priority, string> = { grail: 'Grail', want: 'Wanted', maybe: 'Maybe' };
const SECTION_LABELS: Record<Priority, string> = { grail: 'Grails', want: 'Wanted', maybe: 'Maybe' };

export const WISH_SORTS = ['priority', 'price', 'added'] as const;
export type WishSort = (typeof WISH_SORTS)[number];
export const WISH_SORT_LABELS: Record<WishSort, string> = { priority: 'Priority', price: 'Price', added: 'Added' };

/** Splits a collection into what is owned and what is wanted. */
export function splitWishes(all: VinylRecord[]): [VinylRecord[], WishedRecord[]] {
  const owned: VinylRecord[] = [];
  const wished: WishedRecord[] = [];
  for (const record of all) {
    if (record.wish) wished.push(record as WishedRecord);
    else owned.push(record);
  }
  return [owned, wished];
}

export const newWish = (source = '', now = Date.now()): Wish => ({
  priority: 'want',
  maxPrice: null,
  anyPressing: true,
  note: '',
  source,
  addedAt: now,
});

/** The wishlist under its headings, in the chosen order. */
export function groupWishes(wishes: WishedRecord[], sort: WishSort): { label: string; wishes: WishedRecord[] }[] {
  const newest = [...wishes].sort((a, b) => b.wish.addedAt - a.wish.addedAt);
  if (!newest.length) return [];
  if (sort === 'added') return [{ label: 'Newest first', wishes: newest }];
  if (sort === 'price') {
    const limit = (r: WishedRecord) => r.wish.maxPrice ?? Number.MAX_VALUE;
    return [{ label: 'Lowest limit first', wishes: newest.sort((a, b) => limit(a) - limit(b)) }];
  }
  return PRIORITIES.map((priority) => ({
    label: SECTION_LABELS[priority],
    wishes: newest.filter((r) => r.wish.priority === priority),
  })).filter((group) => group.wishes.length);
}

export const priceLimit = (r: WishedRecord): string =>
  r.wish.maxPrice === null ? 'No price limit' : `Up to ${formatMoney(r.wish.maxPrice, r.purchase.currency)}`;

/** What it would cost to buy everything at its limit, with each currency totalled apart. */
export function budget(wishes: WishedRecord[]): string {
  const cents = new Map<string, number>();
  let priced = 0;
  for (const r of wishes) {
    if (r.wish.maxPrice === null) continue;
    priced += 1;
    cents.set(r.purchase.currency, (cents.get(r.purchase.currency) ?? 0) + Math.round(r.wish.maxPrice * 100));
  }
  if (!priced) return 'No price limits set';
  const total = [...cents].map(([currency, value]) => formatMoney(value / 100, currency)).join(' + ');
  const open = wishes.length - priced;
  if (open) return `Up to ${total} for ${priced} · ${open} with no limit`;
  return priced === 1 ? `Up to ${total}` : `Up to ${total} for all ${priced}`;
}

/** What tells this pressing from others, for example "Blue · 2016 · UK · HW-011". */
export const pressingName = (r: VinylRecord): string =>
  [r.edition.name, r.edition.color, r.year, r.country, r.catalogNumber].filter(Boolean).join(' · ') || 'This pressing';

export const lookingFor = (r: WishedRecord): string => (r.wish.anyPressing ? 'Any pressing' : pressingName(r));

/** What a release, or a search result, can be recognised by. */
export interface Release {
  artist: string;
  title: string;
  barcode?: string;
  discogsId?: number | null;
  mbid?: string;
  /** The search result it is, such as "itunes:123". */
  source?: string;
}

export const releaseOf = (c: Candidate): Release => ({
  artist: c.artist,
  title: c.title,
  barcode: c.barcode,
  discogsId: c.source === 'discogs' ? Number(c.id) : null,
  mbid: c.source === 'musicbrainz' ? c.id : '',
  source: `${c.source}:${c.id}`,
});

/**
 * How a release answers a wish: it is the very one saved, it is another pressing
 * of an album wanted in any pressing, or it is not the pressing being held out for.
 */
export type Fit = 'exact' | 'fits' | 'other';

function isSaved(r: WishedRecord, release: Release): boolean {
  if (release.source && r.wish.source === release.source) return true;
  // Two different Discogs releases are different pressings, whatever else they share.
  if (release.discogsId && r.links.discogsId) return r.links.discogsId === release.discogsId;
  if (release.mbid && r.links.mbid === release.mbid) return true;
  const code = cleanBarcode(release.barcode ?? '');
  return Boolean(code) && barcodeVariants(code).includes(cleanBarcode(r.barcode));
}

/** The wish that a release answers best, if any. */
export function matchWish(wishes: WishedRecord[], release: Release): { record: WishedRecord; fit: Fit } | undefined {
  const saved = wishes.find((r) => isSaved(r, release));
  if (saved) return { record: saved, fit: 'exact' };
  const same = wishes.filter((r) => sameAlbum(r, release));
  const open = same.find((r) => r.wish.anyPressing);
  if (open) return { record: open, fit: 'fits' };
  return same.length ? { record: same[0], fit: 'other' } : undefined;
}

export const FIT_NOTES: Record<Fit, string> = {
  exact: 'On your wishlist',
  fits: 'On your wishlist (any pressing)',
  other: 'You want another pressing',
};

/** A remark about a search result that the wishlist has something to say on. */
export function wishNote(wishes: WishedRecord[], c: Candidate): string {
  const match = matchWish(wishes, releaseOf(c));
  return match ? FIT_NOTES[match.fit] : '';
}

/** Keeps a wish's note with the record it turns into. */
export function withNote(notes: string, note: string): string {
  if (!note.trim() || notes.includes(note.trim())) return notes;
  return [notes.trim(), note.trim()].filter(Boolean).join('\n\n');
}

export interface Bought {
  price: number | null;
  date: string;
  store: string;
  media: Grade;
  sleeve: Grade;
}

/** The owned record a wish becomes once it has been bought. */
export function boughtRecord(r: WishedRecord, bought: Bought, now = Date.now()): VinylRecord {
  return {
    ...r,
    wish: null,
    purchase: { ...r.purchase, price: bought.price, date: bought.date, store: bought.store.trim() },
    condition: { media: bought.media, sleeve: bought.sleeve },
    notes: withNote(r.notes, r.wish.note),
    // It joins the collection now, however long it was wanted.
    createdAt: now,
  };
}

/** A typed price: null when empty, undefined when it is not a price. */
export function parsePrice(text: string): number | null | undefined {
  if (!text.trim()) return null;
  const value = Number(text.trim().replace(',', '.'));
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}
