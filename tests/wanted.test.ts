import { describe, expect, it } from 'vitest';
import { emptyRecord, type VinylRecord } from '../src/data/types';
import { matchWish, newWish, type Release, type WishedRecord } from '../src/data/wishlist';
import { buildSharedList, sharedRecord, type SharedList } from '../src/friends/payload';
import type { Friend } from '../src/friends/store';
import { nameList, wantedLines } from '../src/friends/text';
import { releaseOfRecord, wantedBy, type Wanter } from '../src/friends/wanted';

const wished = (id: string, change: Partial<VinylRecord> = {}, wish = {}): WishedRecord => ({
  ...emptyRecord('USD'),
  id,
  artist: 'North Pier',
  title: id,
  ...change,
  wish: { ...newWish('', 1000), ...wish },
});
const withIds = (discogsId: number | null, mbid = '') => ({ links: { discogsId, mbid, coverUrl: '' } });
const listOf = (...wishes: WishedRecord[]): SharedList => buildSharedList(wishes, { name: 'Friend', limits: true, notes: true });
const friend = (id: string, name = id): Friend => ({ id, name, code: `WISH${id}`, addedAt: 1, lastSeen: null, seen: null });
const release = (change: Partial<Release> = {}): Release => ({ artist: 'North Pier', title: 'Harbour Lights', barcode: '', discogsId: null, mbid: '', source: '', ...change });

describe('which friends want a release', () => {
  it('finds the very pressing by its Discogs id, whatever else differs', () => {
    const list = listOf(wished('a', { title: 'Harbour Lights', ...withIds(101) }, { anyPressing: false }));
    const [found] = wantedBy([{ friend: friend('marcus'), list }], release({ discogsId: 101 }));
    expect(found.fit).toBe('exact');
    expect(found.friend.id).toBe('marcus');
    expect(found.wish.id).toBe('a');
  });

  it('tells another pressing from the one wanted: any pressing fits, a chosen one does not', () => {
    const open = listOf(wished('a', { title: 'Harbour Lights', ...withIds(101) }, { anyPressing: true }));
    const chosen = listOf(wished('a', { title: 'Harbour Lights', ...withIds(101) }, { anyPressing: false }));
    const other = release({ discogsId: 102 });
    expect(wantedBy([{ friend: friend('f'), list: open }], other)[0].fit).toBe('fits');
    expect(wantedBy([{ friend: friend('f'), list: chosen }], other)[0].fit).toBe('other');
  });

  it('knows a barcode written as UPC-A or EAN-13', () => {
    const list = listOf(wished('a', { title: 'Harbour Lights', barcode: '0 36000 29145 2' }, { anyPressing: false }));
    expect(wantedBy([{ friend: friend('f'), list }], release({ title: 'Something Else', barcode: '0036000291452' }))[0].fit).toBe('exact');
    expect(wantedBy([{ friend: friend('f'), list }], release({ title: 'Something Else', barcode: '036000291452' }))[0].fit).toBe('exact');
  });

  it('knows an album under a different edition name or with “The” in front', () => {
    const list = listOf(wished('a', { artist: 'The North Pier', title: 'Harbour Lights (Deluxe Edition)' }));
    expect(wantedBy([{ friend: friend('f'), list }], release())[0].fit).toBe('fits');
  });

  it('finds nothing for another album, a friend with no list, or a friend who has stopped', () => {
    const list = listOf(wished('a', { title: 'Slow Burn' }), wished('b', { artist: 'Ada Moss', title: 'Harbour Lights' }));
    expect(wantedBy([{ friend: friend('f'), list }], release())).toEqual([]);
    expect(wantedBy([{ friend: friend('f'), list: null }, { friend: friend('g'), list: undefined }], release())).toEqual([]);
    expect(wantedBy([], release())).toEqual([]);
  });

  it('lists each friend once, with the closest of their wishes, in the order the friends are listed', () => {
    const both = listOf(
      wished('chosen', { title: 'Harbour Lights', ...withIds(102) }, { anyPressing: false }),
      wished('exact', { title: 'Harbour Lights', ...withIds(101) }, { anyPressing: false }),
    );
    const none = listOf(wished('x', { title: 'Slow Burn' }));
    const open = listOf(wished('open', { title: 'Harbour Lights' }, { anyPressing: true }));
    const found = wantedBy(
      [{ friend: friend('dana'), list: both }, { friend: friend('sam'), list: none }, { friend: friend('marcus'), list: open }],
      release({ discogsId: 101 }),
    );
    expect(found.map((w) => [w.friend.id, w.fit, w.wish.id])).toEqual([['dana', 'exact', 'exact'], ['marcus', 'fits', 'open']]);
  });

  it('says the same as asking about every wish, however the wishes are mixed', () => {
    // A seeded shuffle, so that a failure can be run again.
    let seed = 20240601;
    const next = (n: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed % n;
    };
    const pick = <T,>(items: readonly T[]): T => items[next(items.length)];
    const artists = ['North Pier', 'The North Pier', 'Velvet Hour', 'Ada Moss'];
    const titles = ['Harbour Lights', 'Harbour Lights (Deluxe Edition)', 'Slow Burn', 'Slow Burn - EP', 'Paper Moons', 'Tides'];
    const discogs = [null, null, 101, 102, 103];
    const mbids = ['', '', 'mb-1', 'mb-2'];
    const barcodes = ['', '', '036000291452', '0036000291452', '5012345678900', '0123456789012'];

    const wishes = Array.from({ length: 160 }, (_, i) =>
      wished(`w${i}`, { artist: pick(artists), title: pick(titles), barcode: pick(barcodes), ...withIds(pick(discogs), pick(mbids)) }, { anyPressing: next(2) === 0 }),
    );
    const list = listOf(...wishes);
    const all = list.wishes.map(sharedRecord);
    let matched = 0;
    for (let i = 0; i < 600; i += 1) {
      const asked = release({ artist: pick(artists), title: pick(titles), barcode: pick(barcodes), discogsId: pick(discogs), mbid: pick(mbids) });
      const expected = matchWish(all, asked);
      const [found] = wantedBy([{ friend: friend('f'), list }], asked);
      expect(found && [found.wish.id, found.fit]).toEqual(expected && [expected.record.id, expected.fit]);
      if (expected) matched += 1;
    }
    // The shuffle has to have matched and missed plenty, or this proves nothing.
    expect(matched).toBeGreaterThan(150);
    expect(matched).toBeLessThan(590);
  });

  it('asks about a record of yours by what it is', () => {
    const owned: VinylRecord = { ...emptyRecord('USD'), id: 'mine', artist: 'North Pier', title: 'Harbour Lights', barcode: '036000291452', ...withIds(101, 'mb-1') };
    expect(releaseOfRecord(owned)).toEqual({ artist: 'North Pier', title: 'Harbour Lights', barcode: '036000291452', discogsId: 101, mbid: 'mb-1', source: '' });
    const list = listOf(wished('a', { title: 'Harbour Lights', ...withIds(101) }, { anyPressing: false }));
    expect(wantedBy([{ friend: friend('f'), list }], releaseOfRecord(owned))[0].fit).toBe('exact');
  });
});

describe('how friends who want a record are named', () => {
  const wants = (name: string, fit: Wanter['fit']): Wanter => ({ friend: friend(name.toLowerCase(), name), wish: listOf(wished('a')).wishes[0], fit });

  it('names one, two, three, and then counts', () => {
    expect(nameList([])).toBe('');
    expect(nameList(['Marcus'])).toBe('Marcus');
    expect(nameList(['Marcus', 'Dana'])).toBe('Marcus and Dana');
    expect(nameList(['Marcus', 'Dana', 'Sam'])).toBe('Marcus, Dana and Sam');
    expect(nameList(['Marcus', 'Dana', 'Sam', 'Lee'])).toBe('Marcus, Dana and 2 more');
    expect(nameList(['Marcus', 'Dana', 'Sam', 'Lee', 'Kim'])).toBe('Marcus, Dana and 3 more');
  });

  it('says nothing when no one wants it', () => {
    expect(wantedLines([])).toEqual([]);
  });

  it('says who wants this, and who wants another pressing, apart', () => {
    expect(wantedLines([wants('Marcus', 'exact')])).toEqual([{ text: 'Marcus wants this', other: false }]);
    expect(wantedLines([wants('Marcus', 'exact'), wants('Dana', 'fits')])).toEqual([{ text: 'Marcus and Dana want this', other: false }]);
    expect(wantedLines([wants('Sam', 'other')])).toEqual([{ text: 'Sam wants another pressing', other: true }]);
    expect(wantedLines([wants('Marcus', 'fits'), wants('Sam', 'other'), wants('Lee', 'other')])).toEqual([
      { text: 'Marcus wants this', other: false },
      { text: 'Sam and Lee want another pressing', other: true },
    ]);
  });

  it('can say what “this” is, under a song', () => {
    expect(wantedLines([wants('Marcus', 'exact')], 'this record')).toEqual([{ text: 'Marcus wants this record', other: false }]);
  });
});
