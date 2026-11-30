import { afterEach, describe, expect, it, vi } from 'vitest';
import { sampleRecords } from '../src/data/sample';
import { emptyRecord, type VinylRecord } from '../src/data/types';
import { discogsCollection, type Wait } from '../src/discogs/collection';
import { fillGaps, planRefresh, refreshRecords, type RefreshItem } from '../src/discogs/refresh';
import { LookupError } from '../src/lookup/http';
import type { DiscogsRelease } from '../src/lookup/mapRelease';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const noWait: Wait = async () => {};

afterEach(() => vi.unstubAllGlobals());

/** A whole release as Discogs gives it. */
const release = (id: number, extra: Partial<DiscogsRelease> = {}): DiscogsRelease => ({
  id,
  title: 'Aqualung',
  artists: [{ name: 'Jethro Tull' }],
  year: 1971,
  country: 'UK',
  labels: [{ name: 'Island Records (3)', catno: 'ILPS 9145' }],
  formats: [{ name: 'Vinyl', qty: '1', descriptions: ['LP', 'Album'] }],
  genres: ['Rock'],
  styles: ['Prog Rock'],
  identifiers: [{ type: 'Barcode', value: '5 012394 144777' }],
  images: [{ type: 'primary', uri: 'https://i.discogs.com/full.jpeg' }],
  tracklist: [
    { position: 'A1', title: 'Aqualung', duration: '6:34' },
    { position: '', title: 'Side two', type_: 'heading' },
    { position: 'B1', title: 'Hymn 43', duration: '3:15' },
  ],
  ...extra,
});

/** A record as a collection import leaves it: linked to its release, with no tracklist. */
const imported = (title: string, discogsId: number | null, extra: Partial<VinylRecord> = {}): VinylRecord => ({
  ...emptyRecord(),
  artist: 'Jethro Tull',
  title,
  year: 1971,
  label: 'Island Records',
  catalogNumber: 'ILPS 9145',
  genres: ['Rock'],
  styles: ['Prog Rock'],
  links: { discogsId, mbid: '', coverUrl: 'https://i.discogs.com/small.jpeg' },
  ...extra,
});

const withTracks = { tracklist: [{ position: '1', title: 'Mine', duration: '', artist: '' }] };

describe('which records to fill in', () => {
  it('takes linked records with no tracklist, once per release', () => {
    const a = imported('A', 1);
    const copy = imported('A', 1);
    const b = imported('B', 2);
    const plan = planRefresh([a, copy, b], false);
    expect(plan.records).toBe(3);
    expect(plan.toRefresh.map((i) => [i.releaseId, i.records.length])).toEqual([[1, 2], [2, 1]]);
  });

  it('leaves out records with a tracklist, without a link, samples and wishes', () => {
    const wish = { ...imported('Wanted', 4), wish: { priority: 'want', maxPrice: null, anyPressing: true, note: '', source: '', addedAt: 0 } } as VinylRecord;
    const plan = planRefresh(
      [imported('Has tracks', 1, withTracks), imported('No link', null), { ...imported('Sample', 3), id: 'sample-3' }, wish, ...sampleRecords('USD')],
      false,
    );
    expect(plan).toEqual({ toRefresh: [], records: 0 });
  });

  it('can take records that already have a tracklist too', () => {
    const plan = planRefresh([imported('Has tracks', 1, withTracks), imported('No tracks', 2)], true);
    expect(plan.toRefresh.map((i) => i.releaseId)).toEqual([1, 2]);
  });
});

describe('filling in what is missing', () => {
  it('adds the tracklist, country and barcode', () => {
    const next = fillGaps(imported('Aqualung', 1), release(1))!;
    expect(next.tracklist.map((t) => [t.position, t.title, t.duration])).toEqual([
      ['A1', 'Aqualung', '6:34'],
      ['B1', 'Hymn 43', '3:15'],
    ]);
    expect(next.country).toBe('UK');
    expect(next.barcode).toBe('5012394144777');
  });

  it('never replaces what the record already has', () => {
    const mine = imported('Aqualung', 1, {
      ...withTracks,
      year: 1990,
      country: 'Japan',
      barcode: '123',
      label: 'My label',
      catalogNumber: 'MINE 1',
      genres: ['Folk'],
      styles: ['Mine'],
      links: { discogsId: 1, mbid: '', coverUrl: 'https://i.discogs.com/mine.jpeg' },
    });
    expect(fillGaps(mine, release(1))).toBeNull();
  });

  it('fills a gap without touching the rest of the record', () => {
    const mine = imported('Aqualung', 1, {
      notes: 'First press',
      rating: 5,
      tags: ['Prog'],
      condition: { media: 'NM', sleeve: 'VG+' },
      purchase: { price: 20, currency: 'GBP', date: '2020-01-01', store: 'Leeds' },
      edition: { isSpecial: true, name: 'Mine', color: 'Red', numbering: '3/100', notes: 'x' },
      format: { size: '10"', speed: '45', discs: 2, text: 'mine' },
      coverVersion: 7,
    });
    const next = fillGaps(mine, release(1))!;
    expect(next.tracklist).toHaveLength(2);
    const { tracklist: _a, country: _b, barcode: _c, ...rest } = next;
    const { tracklist: _d, country: _e, barcode: _f, ...before } = mine;
    expect(rest).toEqual(before);
  });

  it('adds a missing cover, label and genres', () => {
    const bare = imported('Aqualung', 1, { label: '', catalogNumber: '', genres: [], styles: [], year: null, links: { discogsId: 1, mbid: '', coverUrl: '' } });
    const next = fillGaps(bare, release(1))!;
    expect(next).toMatchObject({
      year: 1971,
      label: 'Island Records',
      catalogNumber: 'ILPS 9145',
      genres: ['Rock'],
      styles: ['Prog Rock'],
      links: { discogsId: 1, coverUrl: 'https://i.discogs.com/full.jpeg' },
    });
  });

  it('has nothing to add when the release has no tracklist and nothing else is new', () => {
    const done = imported('Aqualung', 1, { country: 'UK', barcode: '5012394144777' });
    expect(fillGaps(done, release(1, { tracklist: [] }))).toBeNull();
  });
});

describe('filling in many records', () => {
  const item = (id: number, ...records: VinylRecord[]): RefreshItem => ({ releaseId: id, records });
  const live = (...records: VinylRecord[]) => {
    const map = new Map(records.map((r) => [r.id, r]));
    return { map, latest: (id: string) => map.get(id), save: vi.fn(async (r: VinylRecord) => void map.set(r.id, r)) };
  };
  const live_signal = () => new AbortController().signal;

  it('reads a release once and fills every copy of it', async () => {
    const a = imported('A', 1);
    const copy = imported('A', 1);
    const { latest, save, map } = live(a, copy);
    const fetch = vi.fn(async (id: number) => release(id));
    const progress: number[] = [];
    const result = await refreshRecords([item(1, a, copy)], fetch, latest, save, live_signal(), (n) => progress.push(n));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ updated: 2, nothingNew: 0, failed: [], problem: '' });
    expect([...map.values()].every((r) => r.tracklist.length === 2)).toBe(true);
    expect(progress).toEqual([1]);
  });

  it('builds on the record as it is when saved, not as it was when listed', async () => {
    const listed = imported('A', 1);
    const { latest, save, map } = live({ ...listed, notes: 'typed meanwhile' });
    await refreshRecords([item(1, listed)], async (id) => release(id), latest, save, live_signal(), () => {});
    expect(map.get(listed.id)).toMatchObject({ notes: 'typed meanwhile', country: 'UK' });
  });

  it('does not bring back a record deleted meanwhile', async () => {
    const gone = imported('Gone', 1);
    const { latest, save } = live();
    const result = await refreshRecords([item(1, gone)], async (id) => release(id), latest, save, live_signal(), () => {});
    expect(save).not.toHaveBeenCalled();
    expect(result.updated).toBe(0);
  });

  it('saves nothing for a release with nothing to add, and says so', async () => {
    const a = imported('A', 1, { country: 'UK', barcode: '5012394144777' });
    const { latest, save } = live(a);
    const result = await refreshRecords([item(1, a)], async (id) => release(id, { tracklist: [] }), latest, save, live_signal(), () => {});
    expect(save).not.toHaveBeenCalled();
    expect(result).toMatchObject({ updated: 0, nothingNew: 1 });
  });

  it('carries on past a release Discogs no longer has', async () => {
    const a = imported('Gone', 1);
    const b = imported('Fine', 2);
    const { latest, save, map } = live(a, b);
    const progress: number[] = [];
    const result = await refreshRecords(
      [item(1, a), item(2, b)],
      async (id) => {
        if (id === 1) throw new LookupError('Discogs returned an error (404).', 404);
        return release(id);
      },
      latest,
      save,
      live_signal(),
      (n) => progress.push(n),
    );
    expect(result.updated).toBe(1);
    expect(result.failed.map((f) => f.item.releaseId)).toEqual([1]);
    expect(result.problem).toBe('');
    expect(map.get(b.id)!.tracklist).toHaveLength(2);
    expect(progress).toEqual([1, 2]);
  });

  it.each([
    ['a rejected token', new LookupError('Discogs rejected the token.', 401)],
    ['a busy Discogs', new LookupError('Discogs is busy or rate limited.', 429)],
    ['no connection', new LookupError('Could not reach Discogs. Try again.')],
    ['a server error', new LookupError('Discogs returned an error (500).', 500)],
  ])('stops on %s, keeping what was saved', async (_name, problem) => {
    const a = imported('A', 1);
    const b = imported('B', 2);
    const c = imported('C', 3);
    const { latest, save } = live(a, b, c);
    const fetch = vi.fn(async (id: number) => {
      if (id === 2) throw problem;
      return release(id);
    });
    const result = await refreshRecords([item(1, a), item(2, b), item(3, c)], fetch, latest, save, live_signal(), () => {});
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.updated).toBe(1);
    expect(result.problem).toBe(problem.message);
    expect(result.failed).toEqual([]);
  });

  it('stops between releases when the user asks, without calling it a problem', async () => {
    const controller = new AbortController();
    const a = imported('A', 1);
    const b = imported('B', 2);
    const { latest, save } = live(a, b);
    const result = await refreshRecords(
      [item(1, a), item(2, b)],
      async (id) => release(id),
      latest,
      save,
      controller.signal,
      () => controller.abort(),
    );
    expect(result).toMatchObject({ updated: 1, problem: '' });
  });

  it('does not report the request that stopping cut off as a failure', async () => {
    const controller = new AbortController();
    const a = imported('A', 1);
    const { latest, save } = live(a);
    const result = await refreshRecords(
      [item(1, a)],
      async () => {
        controller.abort();
        throw controller.signal.reason;
      },
      latest,
      save,
      controller.signal,
      () => {},
    );
    expect(result).toEqual({ updated: 0, nothingNew: 0, failed: [], problem: '' });
  });

  it('stops at a record it cannot save and says which', async () => {
    const a = imported('Aqualung', 1);
    const { latest } = live(a);
    const result = await refreshRecords(
      [item(1, a)],
      async (id) => release(id),
      latest,
      async () => {
        throw new Error('Storage is full.');
      },
      live_signal(),
      () => {},
    );
    expect(result.problem).toBe('Could not save “Aqualung”: Storage is full.');
    expect(result.updated).toBe(0);
  });

  it('finds nothing more to do once everything is filled in', async () => {
    const records = [imported('A', 1), imported('B', 2)];
    const { latest, save, map } = live(...records);
    await refreshRecords(planRefresh(records).toRefresh, async (id) => release(id), latest, save, live_signal(), () => {});
    expect(planRefresh([...map.values()]).records).toBe(0);
  });
});

describe('reading a whole release', () => {
  it('asks Discogs for the release with the token', async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => json(release(42)));
    vi.stubGlobal('fetch', fetch);
    const found = await discogsCollection('t', { wait: noWait }).release(42);
    expect(found.tracklist).toHaveLength(3);
    expect(fetch.mock.calls[0][0]).toBe('https://api.discogs.com/releases/42');
    expect(fetch.mock.calls[0][1]).toMatchObject({ cache: 'no-store', headers: { Authorization: 'Discogs token=t' } });
  });

  it('does not take an unexpected reply for a release', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ message: 'nope' })));
    await expect(discogsCollection('t', { wait: noWait }).release(1)).rejects.toThrow('unexpected reply');
  });

  it('passes on that Discogs no longer has it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({}, 404)));
    await expect(discogsCollection('t', { wait: noWait }).release(1)).rejects.toMatchObject({ status: 404 });
  });

  it('waits and tries again when told it is too fast', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({}, 429)).mockResolvedValue(json(release(1)));
    vi.stubGlobal('fetch', fetch);
    const onPause = vi.fn();
    await discogsCollection('t', { wait: noWait, onPause }).release(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(onPause).toHaveBeenCalledOnce();
  });
});
