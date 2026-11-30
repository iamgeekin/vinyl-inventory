import { sortRecords } from '../data/sort';
import { emptyRecord, GRADES, type Grade, type VinylRecord } from '../data/types';
import { draftFromDiscogs } from '../lookup/mapRelease';
import { albumTitleKey, sameAlbum } from '../lookup/text';
import { isSample } from '../sync/move';
import type { CollectionFields, CollectionItem } from './collection';

// Copies the token owner's Discogs collection into the app.

export interface ImportContext {
  /** The currency of new records, which Discogs does not say. */
  currency: string;
  /** Folder names by ID. */
  folders: ReadonlyMap<number, string>;
  fields: CollectionFields;
}

/** Discogs' own folders: 0 lists everything and 1 is where new releases land. Neither tells anything about a record. */
const PLAIN_FOLDERS = [0, 1];

/** What Discogs calls the formats of a record. Anything else, such as CD or Cassette, is not one. */
const DISC_FORMATS = ['Vinyl', 'Shellac', 'Acetate'];

export function isRecord(item: CollectionItem): boolean {
  const formats = item.basic_information?.formats;
  // Without a format there is nothing to say it is not a record.
  return !formats?.length || formats.some((f) => f.name !== undefined && DISC_FORMATS.includes(f.name));
}

const GRADE_NAMES: [RegExp, Grade][] = [
  [/^mint\b/i, 'M'],
  [/^near mint\b/i, 'NM'],
  [/^very good plus\b/i, 'VG+'],
  [/^very good\b/i, 'VG'],
  [/^good plus\b/i, 'G+'],
  [/^good\b/i, 'G'],
  [/^fair\b/i, 'F'],
  [/^poor\b/i, 'P'],
];

/** "Very Good Plus (VG+)" is VG+. Values that are no grade, such as "Generic" or "Not Graded", are left empty. */
export function gradeFromDiscogs(value: string | undefined): Grade {
  const text = value?.trim() ?? '';
  const exact = GRADES.find((g) => g !== '' && g === text);
  return exact ?? GRADE_NAMES.find(([name]) => name.test(text))?.[1] ?? '';
}

/** A collection item as a record of the app. */
export function recordFromItem(item: CollectionItem, context: ImportContext, id?: string): VinylRecord {
  const info = item.basic_information ?? {};
  const cover = info.cover_image || info.thumb || '';
  // The same mapping as a release added from a search, with what a collection listing leaves out.
  const draft = draftFromDiscogs({
    id: info.id ?? item.id ?? 0,
    title: info.title,
    artists: info.artists,
    year: info.year,
    labels: info.labels,
    formats: info.formats,
    genres: info.genres,
    styles: info.styles,
    images: cover ? [{ type: 'primary', uri: cover }] : [],
  });
  const base = emptyRecord(context.currency);
  const field = (fieldId: number | undefined) =>
    fieldId === undefined ? '' : (item.notes?.find((n) => n.field_id === fieldId)?.value?.trim() ?? '');
  const folder =
    item.folder_id !== undefined && !PLAIN_FOLDERS.includes(item.folder_id)
      ? (context.folders.get(item.folder_id)?.trim() ?? '')
      : '';
  const added = Date.parse(item.date_added ?? '');
  return {
    ...base,
    ...draft,
    id: id ?? base.id,
    artist: draft.artist.trim() || 'Unknown artist',
    title: draft.title.trim(),
    condition: {
      media: gradeFromDiscogs(field(context.fields.media)),
      sleeve: gradeFromDiscogs(field(context.fields.sleeve)),
    },
    rating: typeof item.rating === 'number' ? Math.min(5, Math.max(0, Math.round(item.rating))) : 0,
    notes: field(context.fields.notes),
    tags: folder ? [folder] : [],
    // When it joined the collection on Discogs, which is what orders records bought on the same day.
    createdAt: Number.isFinite(added) ? added : base.createdAt,
  };
}

export interface ImportItem {
  releaseId: number;
  /** The copies still to import, the one added to Discogs first at the front. */
  copies: CollectionItem[];
  /** The first copy as a record, for showing. */
  record: VinylRecord;
  /** A record of yours that does not say which release it is but looks like the same album. */
  similar: VinylRecord | undefined;
}

export interface ImportPlan {
  toImport: ImportItem[];
  /** Copies the app already has. */
  alreadyThere: number;
  /** Copies left out because they are not records, such as CDs. */
  notRecords: number;
}

const addedAt = (item: CollectionItem) => {
  const time = Date.parse(item.date_added ?? '');
  return Number.isFinite(time) ? time : 0;
};

/**
 * Compares the copies on Discogs with the records of the app, release by release, so
 * that running it again finds nothing new and never makes a second record of a copy.
 */
export function planImport(collection: CollectionItem[], records: VinylRecord[], context: ImportContext): ImportPlan {
  const have = new Map<number, number>();
  const unlinked = new Map<string, VinylRecord[]>();
  for (const record of records) {
    if (isSample(record) || record.wish) continue;
    const id = record.links.discogsId;
    if (id) have.set(id, (have.get(id) ?? 0) + 1);
    else {
      const key = albumTitleKey(record.title);
      unlinked.set(key, [...(unlinked.get(key) ?? []), record]);
    }
  }

  const releases = new Map<number, CollectionItem[]>();
  let notRecords = 0;
  for (const item of collection) {
    const id = item.basic_information?.id ?? item.id;
    if (!id) continue;
    if (!isRecord(item)) notRecords += 1;
    else releases.set(id, [...(releases.get(id) ?? []), item]);
  }

  const toImport: ImportItem[] = [];
  let alreadyThere = 0;
  for (const [releaseId, found] of releases) {
    const copies = [...found].sort((a, b) => addedAt(a) - addedAt(b) || (a.instance_id ?? 0) - (b.instance_id ?? 0));
    // The copies the app has are taken to be the ones added first.
    const there = Math.min(have.get(releaseId) ?? 0, copies.length);
    alreadyThere += there;
    if (copies.length === there) continue;
    const missing = copies.slice(there);
    const record = recordFromItem(missing[0], context);
    const similar = unlinked.get(albumTitleKey(record.title))?.find((r) => sameAlbum(r, record));
    toImport.push({ releaseId, copies: missing, record, similar });
  }

  const order = new Map(sortRecords(toImport.map((i) => i.record), 'artist').map((r, index) => [r.id, index]));
  toImport.sort((a, b) => order.get(a.record.id)! - order.get(b.record.id)!);
  return { toImport, alreadyThere, notRecords };
}

export interface ImportResult {
  saved: number;
  /** Why importing ended early. Empty if it ran to the end or the user stopped it. */
  problem: string;
}

/** Saves the copies one at a time, so that stopping, or a failure, leaves every record either whole or absent. */
export async function importMissing(
  items: ImportItem[],
  context: ImportContext,
  save: (record: VinylRecord) => Promise<void>,
  signal: AbortSignal,
  onSaved: (saved: number) => void,
): Promise<ImportResult> {
  const result: ImportResult = { saved: 0, problem: '' };
  for (const item of items) {
    for (const copy of item.copies) {
      if (signal.aborted) return result;
      const record = recordFromItem(copy, context);
      try {
        await save(record);
      } catch (e) {
        result.problem = `Could not save “${record.title}”: ${(e as Error).message}`;
        return result;
      }
      result.saved += 1;
      onSaved(result.saved);
    }
  }
  return result;
}
