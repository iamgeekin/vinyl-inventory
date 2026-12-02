import type { VinylRecord } from '../data/types';
import { LookupError } from '../lookup/http';
import { draftFromDiscogs, type DiscogsRelease } from '../lookup/mapRelease';
import { isSample } from '../sync/move';

// Fills in what records linked to Discogs are missing, from the whole release.

export interface RefreshItem {
  releaseId: number;
  /** The records of this release that are missing something. One release is read once, however many copies. */
  records: VinylRecord[];
}

export interface RefreshPlan {
  toRefresh: RefreshItem[];
  /** How many records they come to. */
  records: number;
}

/**
 * The owned records that say which Discogs release they are. By default only those with no
 * tracklist, which is what a collection import leaves out. `everything` takes all of them,
 * to fill in a missing country or barcode too.
 */
export function planRefresh(records: VinylRecord[], everything = false): RefreshPlan {
  const releases = new Map<number, VinylRecord[]>();
  let count = 0;
  for (const record of records) {
    const id = record.links.discogsId;
    if (!id || isSample(record) || record.wish) continue;
    if (!everything && record.tracklist.length) continue;
    releases.set(id, [...(releases.get(id) ?? []), record]);
    count += 1;
  }
  return { toRefresh: [...releases].map(([releaseId, found]) => ({ releaseId, records: found })), records: count };
}

/** Keeps what the record has, and takes the release's only where the record has nothing. */
const keep = <T>(have: T[], found: T[]): T[] => (have.length || !found.length ? have : found);

/**
 * The record with what it was missing filled in, or null if the release has nothing to add.
 * Nothing already there is replaced, so what you typed, and what you chose, stays.
 */
export function fillGaps(record: VinylRecord, release: DiscogsRelease): VinylRecord | null {
  const found = draftFromDiscogs(release);
  const next: VinylRecord = {
    ...record,
    year: record.year ?? found.year,
    country: record.country || found.country,
    label: record.label || found.label,
    catalogNumber: record.catalogNumber || found.catalogNumber,
    barcode: record.barcode || found.barcode,
    genres: keep(record.genres, found.genres),
    styles: keep(record.styles, found.styles),
    tracklist: keep(record.tracklist, found.tracklist),
    links: { ...record.links, coverUrl: record.links.coverUrl || found.links.coverUrl },
  };
  const changed =
    next.year !== record.year ||
    next.country !== record.country ||
    next.label !== record.label ||
    next.catalogNumber !== record.catalogNumber ||
    next.barcode !== record.barcode ||
    next.genres !== record.genres ||
    next.styles !== record.styles ||
    next.tracklist !== record.tracklist ||
    next.links.coverUrl !== record.links.coverUrl;
  return changed ? next : null;
}

export interface RefreshResult {
  /** Records that gained something. */
  updated: number;
  /** Records whose release had nothing to add, such as one with no tracklist on Discogs. */
  nothingNew: number;
  /** Releases Discogs would not give, which concern those releases only. */
  failed: { item: RefreshItem; message: string }[];
  /** Why refreshing ended early. Empty if it ran to the end or the user stopped it. */
  problem: string;
}

/** Refusals that concern one release only, so the rest can still be read. */
const ONE_RELEASE = [400, 404, 410];

/**
 * Reads each release once and fills in the records of it. A record is read again from
 * `latest` just before it is saved, so that a change made in the meantime is not undone,
 * and one deleted in the meantime is not brought back.
 */
export async function refreshRecords(
  items: RefreshItem[],
  fetchRelease: (releaseId: number) => Promise<DiscogsRelease>,
  latest: (recordId: string) => VinylRecord | undefined,
  save: (record: VinylRecord) => Promise<void>,
  signal: AbortSignal,
  onRelease: (done: number) => void,
): Promise<RefreshResult> {
  const result: RefreshResult = { updated: 0, nothingNew: 0, failed: [], problem: '' };
  let done = 0;
  for (const item of items) {
    if (signal.aborted) return result;
    let release: DiscogsRelease;
    try {
      release = await fetchRelease(item.releaseId);
    } catch (e) {
      if (signal.aborted) return result;
      const status = e instanceof LookupError ? e.status : 0;
      if (!ONE_RELEASE.includes(status)) {
        result.problem = (e as Error).message;
        return result;
      }
      result.failed.push({ item, message: (e as Error).message });
      onRelease(++done);
      continue;
    }
    for (const stale of item.records) {
      const current = latest(stale.id);
      if (!current) continue;
      const next = fillGaps(current, release);
      if (!next) {
        result.nothingNew += 1;
        continue;
      }
      try {
        await save(next);
      } catch (e) {
        result.problem = `Could not save “${current.title}”: ${(e as Error).message}`;
        return result;
      }
      result.updated += 1;
    }
    onRelease(++done);
  }
  return result;
}
