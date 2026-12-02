import { matchWish, type Fit, type Release, type WishedRecord } from '../data/wishlist';
import type { VinylRecord } from '../data/types';
import { barcodeVariants, cleanBarcode } from '../lookup/barcode';
import { albumTitleKey } from '../lookup/text';
import { sharedRecord, type SharedList, type SharedWish } from './payload';
import type { Friend } from './store';

/** A friend with a wish that a release answers. */
export interface Wanter {
  friend: Friend;
  wish: SharedWish;
  /** `exact`: the very pressing. `fits`: they take any pressing of the album. `other`: they want a different pressing. */
  fit: Fit;
}

/** What a record you own, or a wish of yours, is as a release, for finding it among friends' wishes. */
export const releaseOfRecord = (r: VinylRecord): Release => ({
  artist: r.artist,
  title: r.title,
  barcode: r.barcode,
  discogsId: r.links.discogsId,
  mbid: r.links.mbid,
  source: '',
});

/** One friend's wishes, with ways to find the few that a release could answer without looking at them all. */
interface Shelf {
  records: WishedRecord[];
  byId: Map<string, SharedWish>;
  discogs: Map<number, number[]>;
  mbid: Map<string, number[]>;
  barcode: Map<string, number[]>;
  album: Map<string, number[]>;
}

const add = <K>(map: Map<K, number[]>, key: K, at: number) => {
  const found = map.get(key);
  if (found) found.push(at);
  else map.set(key, [at]);
};

function shelve(list: SharedList): Shelf {
  const shelf: Shelf = {
    records: list.wishes.map(sharedRecord),
    byId: new Map(list.wishes.map((w) => [w.id, w])),
    discogs: new Map(),
    mbid: new Map(),
    barcode: new Map(),
    album: new Map(),
  };
  shelf.records.forEach((r, i) => {
    if (r.links.discogsId) add(shelf.discogs, r.links.discogsId, i);
    if (r.links.mbid) add(shelf.mbid, r.links.mbid, i);
    const code = cleanBarcode(r.barcode);
    if (code) add(shelf.barcode, code, i);
    const album = albumTitleKey(r.title);
    if (album) add(shelf.album, album, i);
  });
  return shelf;
}

/**
 * The wishes that could answer a release: those with its Discogs or MusicBrainz id or barcode, and
 * those for an album of the same title. Every wish `matchWish` could accept is among them, so that
 * asking it about these alone gives the same answer as asking it about all, in far less time.
 */
function couldAnswer(shelf: Shelf, release: Release, album: string, barcodes: string[]): WishedRecord[] {
  const at = new Set<number>();
  const take = (found: number[] | undefined) => found?.forEach((i) => at.add(i));
  if (release.discogsId) take(shelf.discogs.get(release.discogsId));
  if (release.mbid) take(shelf.mbid.get(release.mbid));
  for (const code of barcodes) take(shelf.barcode.get(code));
  take(shelf.album.get(album));
  // In the order of the list, which decides between equal answers.
  return [...at].sort((a, b) => a - b).map((i) => shelf.records[i]);
}

// A list is looked into once, however often a screen asks about it.
const shelves = new WeakMap<SharedList, Shelf>();
const shelfOf = (list: SharedList): Shelf => {
  let shelf = shelves.get(list);
  if (!shelf) shelves.set(list, (shelf = shelve(list)));
  return shelf;
};

export interface Person {
  friend: Friend;
  /** The last copy of their list this device fetched, or none if there is not one, or they have stopped sharing. */
  list: SharedList | null | undefined;
}

/** Which friends want a release, in the order the friends are listed. Each is there once, with the closest of their wishes. */
export function wantedBy(people: readonly Person[], release: Release): Wanter[] {
  const wanters: Wanter[] = [];
  // Worked out once, however many friends there are.
  const album = albumTitleKey(release.title);
  const barcodes = barcodeVariants(release.barcode ?? '');
  for (const { friend, list } of people) {
    if (!list) continue;
    const shelf = shelfOf(list);
    const match = matchWish(couldAnswer(shelf, release, album, barcodes), release);
    const wish = match && shelf.byId.get(match.record.id);
    if (match && wish) wanters.push({ friend, wish, fit: match.fit });
  }
  return wanters;
}
