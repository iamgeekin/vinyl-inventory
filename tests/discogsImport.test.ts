import { afterEach, describe, expect, it, vi } from 'vitest';
import { sampleRecords } from '../src/data/sample';
import { emptyRecord, type VinylRecord } from '../src/data/types';
import { discogsCollection, type CollectionItem, type Wait } from '../src/discogs/collection';
import {
  gradeFromDiscogs,
  importMissing,
  isRecord,
  planImport,
  recordFromItem,
  type ImportContext,
} from '../src/discogs/import';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const noWait: Wait = async () => {};

afterEach(() => vi.unstubAllGlobals());

const context: ImportContext = {
  currency: 'GBP',
  folders: new Map([[0, 'All'], [1, 'Uncategorized'], [7, 'Jazz']]),
  fields: { media: 1, sleeve: 2, notes: 3 },
};

/** A copy as Discogs lists it. */
const copy = (
  release: number,
  title: string,
  { artist = 'Some Band', ...extra }: Partial<CollectionItem> & { artist?: string } = {},
): CollectionItem => ({
  id: release,
  instance_id: release * 100,
  folder_id: 1,
  date_added: '2020-05-01T10:00:00-07:00',
  rating: 0,
  basic_information: {
    id: release,
    title,
    year: 1999,
    artists: [{ name: artist }],
    labels: [{ name: 'Some Label', catno: 'SL 1' }],
    formats: [{ name: 'Vinyl', qty: '1', descriptions: ['LP', 'Album'] }],
    genres: ['Rock'],
    styles: ['Indie Rock'],
    thumb: '',
    cover_image: `https://i.discogs.com/cover-${release}.jpeg`,
  },
  ...extra,
});

/** A record the app already has, as it would have been saved from a search result. */
const owned = (title: string, discogsId: number | null, artist = 'Some Band'): VinylRecord => ({
  ...emptyRecord(),
  artist,
  title,
  links: { discogsId, mbid: '', coverUrl: '' },
});

describe('turning a collection item into a record', () => {
  const full: CollectionItem = {
    id: 3040,
    instance_id: 77,
    folder_id: 7,
    date_added: '2019-03-04T08:21:54-08:00',
    rating: 4,
    notes: [
      { field_id: 1, value: 'Near Mint (NM or M-)' },
      { field_id: 2, value: 'Very Good Plus (VG+)' },
      { field_id: 3, value: ' First press, bought in Leeds ' },
    ],
    basic_information: {
      id: 3040,
      title: 'Kind of Blue',
      year: 1959,
      artists: [{ name: 'Nirvana (2)' }],
      labels: [{ name: 'Columbia (3)', catno: 'CL 1355' }],
      formats: [{ name: 'Vinyl', qty: '1', descriptions: ['LP', 'Album', 'Limited Edition', '33 ⅓ RPM'], text: 'Blue' }],
      genres: ['Jazz'],
      styles: ['Modal'],
      thumb: 'https://i.discogs.com/thumb.jpeg',
      cover_image: 'https://i.discogs.com/cover.jpeg',
    },
  };

  it('carries over what the listing says', () => {
    const r = recordFromItem(full, context, 'fixed-id');
    expect(r).toMatchObject({
      id: 'fixed-id',
      artist: 'Nirvana',
      title: 'Kind of Blue',
      year: 1959,
      label: 'Columbia',
      catalogNumber: 'CL 1355',
      genres: ['Jazz'],
      styles: ['Modal'],
      rating: 4,
      notes: 'First press, bought in Leeds',
      tags: ['Jazz'],
      wish: null,
      links: { discogsId: 3040, mbid: '', coverUrl: 'https://i.discogs.com/cover.jpeg' },
      condition: { media: 'NM', sleeve: 'VG+' },
      purchase: { price: null, currency: 'GBP', date: '', store: '' },
    });
    expect(r.format).toMatchObject({ size: '12"', speed: '33', discs: 1 });
    expect(r.edition).toMatchObject({ isSpecial: true, color: 'Blue', name: 'Limited Edition' });
    expect(r.createdAt).toBe(Date.parse('2019-03-04T08:21:54-08:00'));
  });

  it('makes a new ID each time unless given one', () => {
    expect(recordFromItem(full, context).id).not.toBe(recordFromItem(full, context).id);
  });

  it('does not turn the default folders into tags', () => {
    expect(recordFromItem({ ...full, folder_id: 0 }, context).tags).toEqual([]);
    expect(recordFromItem({ ...full, folder_id: 1 }, context).tags).toEqual([]);
    expect(recordFromItem({ ...full, folder_id: 99 }, context).tags).toEqual([]);
  });

  it('falls back to the thumbnail, then to no picture', () => {
    const info = full.basic_information!;
    const thumbOnly = { ...full, basic_information: { ...info, cover_image: '' } };
    expect(recordFromItem(thumbOnly, context).links.coverUrl).toBe('https://i.discogs.com/thumb.jpeg');
    const none = { ...full, basic_information: { ...info, cover_image: '', thumb: '' } };
    expect(recordFromItem(none, context).links.coverUrl).toBe('');
  });

  it('copes with a bare item', () => {
    const r = recordFromItem({ id: 5, basic_information: { id: 5, title: 'Only Title' } }, context);
    expect(r).toMatchObject({
      artist: 'Unknown artist',
      title: 'Only Title',
      rating: 0,
      notes: '',
      tags: [],
      condition: { media: '', sleeve: '' },
      links: { discogsId: 5 },
    });
  });

  it('ignores condition and notes when the account has no such fields', () => {
    const r = recordFromItem(full, { ...context, fields: {} });
    expect(r.condition).toEqual({ media: '', sleeve: '' });
    expect(r.notes).toBe('');
  });

  it('keeps a rating within the app range', () => {
    expect(recordFromItem({ ...full, rating: 9 }, context).rating).toBe(5);
    expect(recordFromItem({ ...full, rating: -1 }, context).rating).toBe(0);
  });
});

describe('conditions', () => {
  it.each([
    ['Mint (M)', 'M'],
    ['Near Mint (NM or M-)', 'NM'],
    ['Very Good Plus (VG+)', 'VG+'],
    ['Very Good (VG)', 'VG'],
    ['Good Plus (G+)', 'G+'],
    ['Good (G)', 'G'],
    ['Fair (F)', 'F'],
    ['Poor (P)', 'P'],
    ['VG+', 'VG+'],
    ['Generic', ''],
    ['Not Graded', ''],
    ['', ''],
    [undefined, ''],
  ])('reads %j as %j', (value, grade) => {
    expect(gradeFromDiscogs(value)).toBe(grade);
  });
});

describe('what counts as a record', () => {
  const withFormats = (names: string[]): CollectionItem => ({
    id: 1,
    basic_information: { id: 1, formats: names.map((name) => ({ name })) },
  });

  it('takes vinyl and shellac, also inside a box set', () => {
    expect(isRecord(withFormats(['Vinyl']))).toBe(true);
    expect(isRecord(withFormats(['Shellac']))).toBe(true);
    expect(isRecord(withFormats(['Box Set', 'Vinyl', 'CD']))).toBe(true);
  });

  it('leaves out CDs and tapes', () => {
    expect(isRecord(withFormats(['CD']))).toBe(false);
    expect(isRecord(withFormats(['Cassette']))).toBe(false);
  });

  it('does not drop an item that names no format', () => {
    expect(isRecord({ id: 1, basic_information: { id: 1 } })).toBe(true);
  });
});

describe('what to import', () => {
  it('lists only what the app does not have', () => {
    const collection = [copy(1, 'Have'), copy(2, 'Need'), copy(3, 'Also need')];
    const plan = planImport(collection, [owned('Have', 1)], context);
    expect(plan.toImport.map((i) => i.releaseId).sort()).toEqual([2, 3]);
    expect(plan.alreadyThere).toBe(1);
  });

  it('imports the copies beyond the ones the app has, keeping the oldest as the ones it has', () => {
    const collection = [
      copy(1, 'Twice', { instance_id: 12, date_added: '2022-01-01T00:00:00Z' }),
      copy(1, 'Twice', { instance_id: 11, date_added: '2021-01-01T00:00:00Z' }),
      copy(1, 'Twice', { instance_id: 13, date_added: '2023-01-01T00:00:00Z' }),
    ];
    const plan = planImport(collection, [owned('Twice', 1)], context);
    expect(plan.alreadyThere).toBe(1);
    expect(plan.toImport).toHaveLength(1);
    expect(plan.toImport[0].copies.map((c) => c.instance_id)).toEqual([12, 13]);
  });

  it('does nothing when the app has as many copies as Discogs, or more', () => {
    const plan = planImport([copy(1, 'One')], [owned('One', 1), owned('One', 1)], context);
    expect(plan).toMatchObject({ toImport: [], alreadyThere: 1 });
  });

  it('leaves out what is not a record, and says how many', () => {
    const cd = copy(2, 'On CD');
    cd.basic_information!.formats = [{ name: 'CD' }];
    const plan = planImport([copy(1, 'On vinyl'), cd, { ...cd, instance_id: 5 }], [], context);
    expect(plan.toImport.map((i) => i.releaseId)).toEqual([1]);
    expect(plan.notRecords).toBe(2);
  });

  it('skips items that do not say which release they are', () => {
    const plan = planImport([{ instance_id: 1 }, copy(1, 'Fine')], [], context);
    expect(plan.toImport.map((i) => i.releaseId)).toEqual([1]);
  });

  it('is not fooled by sample records or wishes', () => {
    const wish = { ...owned('Wanted', 1), wish: { priority: 'want', maxPrice: null, anyPressing: true, note: '', source: '', addedAt: 0 } } as VinylRecord;
    const sample = { ...owned('Sample', 2), id: 'sample-2' };
    const plan = planImport([copy(1, 'Wanted'), copy(2, 'Sample')], [wish, sample, ...sampleRecords('USD')], context);
    expect(plan.toImport.map((i) => i.releaseId).sort()).toEqual([1, 2]);
    expect(plan.alreadyThere).toBe(0);
  });

  it('warns about a record of yours that looks the same but has no Discogs link', () => {
    const mine = owned('Abbey Road (Remastered)', null, 'The Beatles');
    const plan = planImport(
      [copy(1, 'Abbey Road', { artist: 'The Beatles' }), copy(2, 'Revolver', { artist: 'The Beatles' })],
      [mine],
      context,
    );
    const byRelease = new Map(plan.toImport.map((i) => [i.releaseId, i]));
    expect(byRelease.get(1)?.similar?.id).toBe(mine.id);
    expect(byRelease.get(2)?.similar).toBeUndefined();
  });

  it('does not take another pressing that is already linked for a duplicate', () => {
    const plan = planImport([copy(2, 'Abbey Road', { artist: 'The Beatles' })], [owned('Abbey Road', 1, 'The Beatles')], context);
    expect(plan.toImport).toHaveLength(1);
    expect(plan.toImport[0].similar).toBeUndefined();
  });

  it('orders the list like the shelf', () => {
    const plan = planImport(
      [copy(1, 'Z', { artist: 'The Zombies' }), copy(2, 'B', { artist: 'Beck' }), copy(3, 'A', { artist: 'Abba' })],
      [],
      context,
    );
    expect(plan.toImport.map((i) => i.record.artist)).toEqual(['Abba', 'Beck', 'The Zombies']);
  });

  it('finds nothing new once everything has been imported', () => {
    const collection = [copy(1, 'One'), copy(2, 'Two'), copy(2, 'Two', { instance_id: 999 }), copy(3, 'Three')];
    const first = planImport(collection, [], context);
    const imported = first.toImport.flatMap((i) => i.copies.map((c) => recordFromItem(c, context)));
    expect(imported).toHaveLength(4);
    expect(planImport(collection, imported, context)).toMatchObject({ toImport: [], alreadyThere: 4 });
  });
});

describe('importing', () => {
  const plan = () => planImport([copy(1, 'One'), copy(2, 'Two'), copy(2, 'Two', { instance_id: 2 }), copy(3, 'Three')], [], context);

  it('saves every copy once', async () => {
    const saved: VinylRecord[] = [];
    const progress: number[] = [];
    const result = await importMissing(
      plan().toImport,
      context,
      async (r) => void saved.push(r),
      new AbortController().signal,
      (n) => progress.push(n),
    );
    expect(result).toEqual({ saved: 4, problem: '' });
    expect(saved.map((r) => r.title).sort()).toEqual(['One', 'Three', 'Two', 'Two']);
    expect(new Set(saved.map((r) => r.id)).size).toBe(4);
    expect(progress).toEqual([1, 2, 3, 4]);
  });

  it('stops between records when the user asks', async () => {
    const controller = new AbortController();
    const save = vi.fn(async () => controller.abort());
    const result = await importMissing(plan().toImport, context, save, controller.signal, () => {});
    expect(save).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ saved: 1, problem: '' });
  });

  it('saves nothing once stopped', async () => {
    const save = vi.fn();
    const result = await importMissing(plan().toImport, context, save, AbortSignal.abort(), () => {});
    expect(save).not.toHaveBeenCalled();
    expect(result.saved).toBe(0);
  });

  it('stops at the first failure and says which record', async () => {
    let calls = 0;
    const result = await importMissing(
      plan().toImport,
      context,
      async () => {
        if (++calls === 3) throw new Error('Storage is full.');
      },
      new AbortController().signal,
      () => {},
    );
    expect(calls).toBe(3);
    expect(result.saved).toBe(2);
    expect(result.problem).toMatch(/^Could not save “.+”: Storage is full\.$/);
  });
});

describe('Discogs requests for importing', () => {
  const page = (n: number, pages: number, releases: CollectionItem[]) => json({ pagination: { pages, page: n }, releases });

  it('reads every page of the collection', async () => {
    const fetch = vi.fn(async (url: string, _init?: RequestInit) =>
      Number(new URL(url).searchParams.get('page')) === 1 ? page(1, 2, [copy(1, 'A'), copy(2, 'B')]) : page(2, 2, [copy(3, 'C')]),
    );
    vi.stubGlobal('fetch', fetch);
    const progress: [number, number][] = [];
    const all = await discogsCollection('t', { wait: noWait }).items('some one', undefined, (p, n) => progress.push([p, n]));
    expect(all.map((i) => i.id)).toEqual([1, 2, 3]);
    expect(progress).toEqual([[1, 2], [2, 2]]);
    expect(fetch.mock.calls[0][0]).toContain('/users/some%20one/collection/folders/0/releases?per_page=100');
    expect(fetch.mock.calls[0][1]).toMatchObject({ cache: 'no-store', headers: { Authorization: 'Discogs token=t' } });
  });

  it('does not take an unexpected reply for an empty collection', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ message: 'nope' })));
    await expect(discogsCollection('t', { wait: noWait }).items('u')).rejects.toThrow('unexpected reply');
  });

  it('reads the folder names', async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) =>
      json({ folders: [{ id: 0, name: 'All' }, { id: 7, name: 'Jazz' }, { id: 8 }, { name: 'No id' }] }),
    );
    vi.stubGlobal('fetch', fetch);
    const folders = await discogsCollection('t', { wait: noWait }).folders('u');
    expect([...folders]).toEqual([[0, 'All'], [7, 'Jazz']]);
    expect(fetch.mock.calls[0][0]).toBe('https://api.discogs.com/users/u/collection/folders');
  });

  it('finds the condition and notes fields by name, whatever their IDs', async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) =>
      json({
        fields: [
          { id: 11, name: 'Media Condition' },
          { id: 12, name: 'Sleeve Condition' },
          { id: 13, name: 'Notes' },
          { id: 14, name: 'Purchased from' },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetch);
    expect(await discogsCollection('t', { wait: noWait }).fields('u')).toEqual({ media: 11, sleeve: 12, notes: 13 });
    expect(fetch.mock.calls[0][0]).toBe('https://api.discogs.com/users/u/collection/fields');
  });

  it('copes with an account that has no fields', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({})));
    expect(await discogsCollection('t', { wait: noWait }).fields('u')).toEqual({});
  });
});
