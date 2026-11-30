import { emptyRecord, normalizeRecord, PRIORITIES, type Priority, type VinylRecord } from '../data/types';
import { newWish, type Release, type WishedRecord } from '../data/wishlist';
import { isHex } from '../theme/color';

/** What a friend is sent about one wish. Never the price paid, purchase details or condition. */
export interface SharedWish {
  /** The owner's id for the record, which stays the same, so that a visit can tell what is new. */
  id: string;
  artist: string;
  title: string;
  year: number | null;
  country: string;
  label: string;
  catalogNumber: string;
  barcode: string;
  format: { size: string; speed: string; discs: number; text: string };
  edition: { name: string; color: string };
  links: { discogsId: number | null; mbid: string; coverUrl: string };
  tracklist: { position: string; title: string; duration: string }[];
  spineColor: string;
  popColor: string;
  /** A small picture, for a record whose cover is only on the owner's device. */
  thumb: string;
  priority: Priority;
  /** Null for no limit, and also when the owner keeps limits private; see `SharedList.limits`. */
  maxPrice: number | null;
  currency: string;
  anyPressing: boolean;
  /** Empty when the owner keeps notes private. */
  note: string;
  addedAt: number;
}

export interface SharedList {
  v: 1;
  /** What the owner is called to friends. */
  name: string;
  /** Whether price limits are shared. When not, a missing limit means nothing. */
  limits: boolean;
  notes: boolean;
  publishedAt: number;
  wishes: SharedWish[];
}

export interface ShareOptions {
  name: string;
  limits: boolean;
  notes: boolean;
}

/** Wishes with tracklists, picture and all, add up to a few KB each: well inside what one database document holds. */
const MAX_WISHES = 300;
const MAX_TRACKS = 60;
const MAX_THUMB = 16000;

export const cleanName = (name: string): string => name.trim().replace(/\s+/g, ' ').slice(0, 40);

/** The copy that friends are sent. `thumbs` maps a record's id to a small picture of its saved cover. */
export function buildSharedList(
  wishes: WishedRecord[],
  options: ShareOptions,
  thumbs: ReadonlyMap<string, string> = new Map(),
  now = Date.now(),
): SharedList {
  // A fixed order, so that the same wishlist always makes the same copy.
  const ordered = [...wishes].sort((a, b) => a.wish.addedAt - b.wish.addedAt || a.id.localeCompare(b.id));
  return {
    v: 1,
    name: cleanName(options.name) || 'A friend',
    limits: options.limits,
    notes: options.notes,
    publishedAt: now,
    wishes: ordered.slice(0, MAX_WISHES).map((r) => ({
      id: r.id,
      artist: r.artist,
      title: r.title,
      year: r.year,
      country: r.country,
      label: r.label,
      catalogNumber: r.catalogNumber,
      barcode: r.barcode,
      format: { size: r.format.size, speed: r.format.speed, discs: r.format.discs, text: r.format.text },
      edition: { name: r.edition.name, color: r.edition.color },
      links: { discogsId: r.links.discogsId, mbid: r.links.mbid, coverUrl: r.links.coverUrl },
      tracklist: r.tracklist.map((t) => ({ position: t.position, title: t.title, duration: t.duration })),
      spineColor: r.spineColor,
      popColor: r.popColor,
      thumb: thumbs.get(r.id) ?? '',
      priority: r.wish.priority,
      maxPrice: options.limits ? r.wish.maxPrice : null,
      currency: r.purchase.currency,
      anyPressing: r.wish.anyPressing,
      note: options.notes ? r.wish.note : '',
      addedAt: r.wish.addedAt,
    })),
  };
}

/** Whether two copies say the same, so that nothing is sent again for the time alone. */
export const sameList = (a: SharedList, b: SharedList): boolean =>
  JSON.stringify({ ...a, publishedAt: 0 }) === JSON.stringify({ ...b, publishedAt: 0 });

/*
 * What arrives from a friend is untrusted: anyone holding their code could have made it, and a
 * damaged copy is possible. Everything is checked, shortened where it can be too long, and only
 * pictures from the places the app already loads them from are kept.
 */

const str = (v: unknown, max = 300): string => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const obj = (v: unknown): Record<string, unknown> => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** Covers are linked from these places only. The same list as the app's offline cache of cover art. */
export const isKnownCoverUrl = (url: string): boolean =>
  /^https:\/\/(i\.discogs\.com|[\w-]+\.mzstatic\.com|coverartarchive\.org|[\w.-]*archive\.org)\//.test(url);

const isThumb = (url: string): boolean => url.length <= MAX_THUMB && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(url);

function parseWish(input: unknown): SharedWish | null {
  const w = obj(input);
  const id = str(w.id, 100);
  const title = str(w.title);
  const artist = str(w.artist);
  if (!id || (!title && !artist)) return null;
  const format = obj(w.format);
  const edition = obj(w.edition);
  const links = obj(w.links);
  const max = num(w.maxPrice);
  const coverUrl = str(links.coverUrl, 600);
  const thumb = str(w.thumb, MAX_THUMB + 1);
  return {
    id,
    artist,
    title,
    year: num(w.year),
    country: str(w.country),
    label: str(w.label),
    catalogNumber: str(w.catalogNumber),
    barcode: str(w.barcode, 40),
    format: { size: str(format.size, 20), speed: str(format.speed, 20), discs: Math.min(20, Math.max(1, num(format.discs) ?? 1)), text: str(format.text) },
    edition: { name: str(edition.name), color: str(edition.color) },
    links: { discogsId: num(links.discogsId), mbid: str(links.mbid, 60), coverUrl: isKnownCoverUrl(coverUrl) ? coverUrl : '' },
    tracklist: (Array.isArray(w.tracklist) ? w.tracklist : []).slice(0, MAX_TRACKS).map((t) => {
      const track = obj(t);
      return { position: str(track.position, 12), title: str(track.title), duration: str(track.duration, 12) };
    }),
    spineColor: isHex(str(w.spineColor, 7)) ? str(w.spineColor, 7) : '',
    popColor: isHex(str(w.popColor, 7)) ? str(w.popColor, 7) : '',
    thumb: isThumb(thumb) ? thumb : '',
    priority: PRIORITIES.find((p) => p === w.priority) ?? 'want',
    maxPrice: max !== null && max >= 0 ? max : null,
    currency: /^[A-Z]{3}$/.test(str(w.currency, 3)) ? str(w.currency, 3) : 'USD',
    anyPressing: w.anyPressing !== false,
    note: str(w.note, 2000),
    addedAt: num(w.addedAt) ?? 0,
  };
}

/** A shared copy as it arrived, made safe, or null when it is not one. */
export function parseSharedList(input: unknown): SharedList | null {
  const l = obj(input);
  if (l.v !== 1 || !Array.isArray(l.wishes)) return null;
  const limits = l.limits === true;
  const notes = l.notes === true;
  const seen = new Set<string>();
  const wishes = l.wishes
    .slice(0, MAX_WISHES)
    .flatMap((w) => parseWish(w) ?? [])
    .filter((w) => !seen.has(w.id) && seen.add(w.id))
    // Whatever was shared, what the owner keeps private is not shown.
    .map((w) => ({ ...w, maxPrice: limits ? w.maxPrice : null, note: notes ? w.note : '' }));
  return { v: 1, name: str(l.name, 40) || 'A friend', limits, notes, publishedAt: num(l.publishedAt) ?? 0, wishes };
}

/** A friend's wish as a record, so that the screens that show wishes can show it. Nothing is saved. */
export function sharedRecord(wish: SharedWish): WishedRecord {
  const record = normalizeRecord({
    id: wish.id,
    artist: wish.artist,
    title: wish.title,
    year: wish.year,
    country: wish.country,
    label: wish.label,
    catalogNumber: wish.catalogNumber,
    barcode: wish.barcode,
    format: wish.format,
    edition: { ...wish.edition, isSpecial: Boolean(wish.edition.name || wish.edition.color) },
    purchase: { price: null, currency: wish.currency, date: '', store: '' },
    tracklist: wish.tracklist.map((t) => ({ ...t, artist: '' })),
    // A picture sent along stands in for a link, so that it needs no second request.
    links: { ...wish.links, coverUrl: wish.thumb || wish.links.coverUrl },
    spineColor: wish.spineColor,
    popColor: wish.popColor,
    coverVersion: 0,
    wish: { priority: wish.priority, maxPrice: wish.maxPrice, anyPressing: wish.anyPressing, note: wish.note, source: '', addedAt: wish.addedAt },
    createdAt: wish.addedAt,
    updatedAt: wish.addedAt,
  });
  return record as WishedRecord;
}


/**
 * Names a release closely enough to know it again, whichever friend's list it is on. A wish kept
 * from a friend holds it, so that its heart stays filled even when it has no Discogs id or barcode.
 */
export const sharedSource = (w: SharedWish): string =>
  `shared:${[w.links.discogsId ?? '', w.artist, w.title, w.year ?? '', w.catalogNumber, w.barcode].join('|').toLowerCase()}`;

/** What a friend's wish is as a release, for finding it among your own wishes. */
export const releaseOfShared = (w: SharedWish): Release => ({
  artist: w.artist,
  title: w.title,
  barcode: w.barcode,
  discogsId: w.links.discogsId,
  mbid: w.links.mbid,
  source: sharedSource(w),
});

/**
 * A wish of your own made from a friend's. You say what you want of it afresh, so it takes none of
 * their priority, limit or note. A picture sent along is saved as the cover; a linked one stays a link.
 */
export function wishFromShared(w: SharedWish, currency: string, now = Date.now()): { record: VinylRecord; cover: string | null } {
  const base = emptyRecord(currency);
  const record: VinylRecord = {
    ...base,
    artist: w.artist,
    title: w.title,
    year: w.year,
    country: w.country,
    label: w.label,
    catalogNumber: w.catalogNumber,
    barcode: w.barcode,
    format: { ...w.format },
    edition: { ...base.edition, name: w.edition.name, color: w.edition.color, isSpecial: Boolean(w.edition.name || w.edition.color) },
    tracklist: w.tracklist.map((t) => ({ ...t, artist: '' })),
    links: { ...w.links },
    spineColor: w.spineColor,
    popColor: w.popColor,
    wish: newWish(sharedSource(w), now),
    createdAt: now,
    updatedAt: now,
  };
  return { record, cover: w.thumb || null };
}
