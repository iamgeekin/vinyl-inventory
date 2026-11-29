import { describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../src/data/backup';
import { formatMoney } from '../src/data/stats';
import { emptyRecord, normalizeRecord, type VinylRecord, type Wish } from '../src/data/types';
import {
  boughtRecord,
  budget,
  groupWishes,
  lookingFor,
  matchWish,
  newWish,
  parsePrice,
  releaseOf,
  splitWishes,
  wishNote,
  withNote,
  type WishedRecord,
} from '../src/data/wishlist';
import type { Candidate } from '../src/lookup/types';

const wished = (id: string, change: Partial<VinylRecord> = {}, wish: Partial<Wish> = {}): WishedRecord => ({
  ...emptyRecord('USD'),
  id,
  artist: 'North Pier',
  title: id,
  ...change,
  wish: { ...newWish('', 1000), ...wish },
});
const priced = (id: string, maxPrice: number | null, currency = 'USD', wish: Partial<Wish> = {}) =>
  wished(id, { purchase: { price: null, currency, date: '', store: '' } }, { maxPrice, ...wish });

const candidate = (change: Partial<Candidate> = {}): Candidate => ({
  source: 'discogs', id: '1', artist: 'North Pier', title: 'Tidal Charts', year: 2016, country: '', label: '', catalogNumber: '',
  formatText: '', isVinyl: true, thumbUrl: '', barcode: '', ...change,
});

describe('stored wishes', () => {
  it('reads a record saved before there was a wishlist as owned', () => {
    expect(normalizeRecord({ id: 'a', title: 'A' }).wish).toBeNull();
  });

  it('fills in and cleans a wish', () => {
    const record = normalizeRecord({ id: 'a', createdAt: 500, wish: { priority: 'urgent', maxPrice: -3, note: 7 } });
    expect(record.wish).toEqual({ priority: 'want', maxPrice: null, anyPressing: true, note: '', source: '', addedAt: 500 });
  });

  it('survives a backup', () => {
    const saved = wished('a', {}, { priority: 'grail', maxPrice: 60, anyPressing: false, note: 'Blue one', source: 'discogs:9' });
    const [read] = parseBackup(JSON.stringify(buildBackup([saved], {}))).records;
    expect(read.wish).toEqual(saved.wish);
  });

  it('is kept apart from the collection', () => {
    const owned = { ...emptyRecord(), id: 'mine' };
    const [records, wishes] = splitWishes([owned, wished('wanted')]);
    expect(records.map((r) => r.id)).toEqual(['mine']);
    expect(wishes.map((r) => r.id)).toEqual(['wanted']);
  });
});

describe('the list', () => {
  const list = [
    priced('old grail', 80, 'USD', { priority: 'grail', addedAt: 1 }),
    priced('maybe', 20, 'USD', { priority: 'maybe', addedAt: 4 }),
    priced('new grail', null, 'USD', { priority: 'grail', addedAt: 3 }),
    priced('wanted', 35, 'USD', { priority: 'want', addedAt: 2 }),
  ];
  const order = (sort: 'priority' | 'price' | 'added') => groupWishes(list, sort).map((g) => [g.label, g.wishes.map((r) => r.id)]);

  it('files by priority, newest first, leaving out empty headings', () => {
    expect(order('priority')).toEqual([
      ['Grails', ['new grail', 'old grail']],
      ['Wanted', ['wanted']],
      ['Maybe', ['maybe']],
    ]);
    expect(groupWishes([list[1]], 'priority').map((g) => g.label)).toEqual(['Maybe']);
    expect(groupWishes([], 'price')).toEqual([]);
  });

  it('sorts by limit, with no limit last, or by date added', () => {
    expect(order('price')[0][1]).toEqual(['maybe', 'wanted', 'old grail', 'new grail']);
    expect(order('added')[0][1]).toEqual(['maybe', 'new grail', 'wanted', 'old grail']);
  });

  it('totals the limits, keeping currencies apart', () => {
    expect(budget(list)).toBe(`Up to ${formatMoney(135, 'USD')} for 3 · 1 with no limit`);
    expect(budget([priced('a', 0.1), priced('b', 0.2), priced('c', 50, 'SGD')])).toBe(
      `Up to ${formatMoney(0.3, 'USD')} + ${formatMoney(50, 'SGD')} for all 3`,
    );
    expect(budget([priced('a', 10)])).toBe(`Up to ${formatMoney(10, 'USD')}`);
    expect(budget([priced('a', null)])).toBe('No price limits set');
  });

  it('says which pressing is wanted', () => {
    const pressing = { year: 2016, country: 'UK', catalogNumber: 'HW-011', edition: { ...emptyRecord().edition, color: 'Blue' } };
    expect(lookingFor(wished('a', pressing))).toBe('Any pressing');
    expect(lookingFor(wished('a', pressing, { anyPressing: false }))).toBe('Blue · 2016 · UK · HW-011');
  });
});

describe('recognising a wish', () => {
  const links = { discogsId: 1, mbid: '', coverUrl: '' };
  const saved = (wish: Partial<Wish> = {}, change: Partial<VinylRecord> = {}) =>
    wished('w', { title: 'Tidal Charts', barcode: '5012345678900', links, ...change }, wish);

  it('knows the very release that was saved', () => {
    expect(matchWish([saved()], releaseOf(candidate()))?.fit).toBe('exact');
    const fromItunes = saved({ source: 'itunes:7' }, { links: { ...links, discogsId: null }, barcode: '' });
    expect(matchWish([fromItunes], releaseOf(candidate({ source: 'itunes', id: '7' })))?.fit).toBe('exact');
  });

  it('knows it by barcode when there is no Discogs release to compare', () => {
    const scanned = candidate({ source: 'musicbrainz', id: 'x', title: 'Other words', barcode: '5012345678900' });
    expect(matchWish([saved()], releaseOf(scanned))?.fit).toBe('exact');
  });

  it('tells another pressing apart, even with the same barcode', () => {
    const other = releaseOf(candidate({ id: '2', barcode: '5012345678900' }));
    expect(matchWish([saved()], other)?.fit).toBe('fits');
    expect(matchWish([saved({ anyPressing: false })], other)?.fit).toBe('other');
    expect(wishNote([saved({ anyPressing: false })], candidate({ id: '2' }))).toBe('You want another pressing');
  });

  it('prefers the exact wish, then one open to any pressing', () => {
    const strict = { ...saved({ anyPressing: false }, { links: { ...links, discogsId: 3 } }), id: 'strict' };
    const open = { ...saved({}, { links: { ...links, discogsId: 4 } }), id: 'open' };
    expect(matchWish([strict, open], releaseOf(candidate({ id: '2' })))?.record.id).toBe('open');
    expect(matchWish([open, strict], releaseOf(candidate({ id: '3' })))?.record.id).toBe('strict');
  });

  it('finds nothing for another album, or before anything is typed', () => {
    expect(matchWish([saved()], releaseOf(candidate({ id: '2', title: 'Another Album' })))).toBeUndefined();
    expect(matchWish([saved()], { artist: '', title: '', barcode: '' })).toBeUndefined();
  });
});

describe('buying a wish', () => {
  it('moves it to the collection with its note and what was paid', () => {
    const before = wished('w', { notes: 'Gatefold', createdAt: 1, coverVersion: 5 }, { note: 'Hold out for blue' });
    const after = boughtRecord(before, { price: 42, date: '2026-11-29', store: ' Corner Wax ', media: 'NM', sleeve: 'VG+' }, 99);
    expect(after).toMatchObject({
      id: 'w',
      wish: null,
      purchase: { price: 42, currency: 'USD', date: '2026-11-29', store: 'Corner Wax' },
      condition: { media: 'NM', sleeve: 'VG+' },
      notes: 'Gatefold\n\nHold out for blue',
      coverVersion: 5,
      createdAt: 99,
    });
  });

  it('does not repeat or add an empty note', () => {
    expect(withNote('Hold out for blue', 'Hold out for blue')).toBe('Hold out for blue');
    expect(withNote('Kept', '  ')).toBe('Kept');
    expect(withNote('', 'New')).toBe('New');
  });

  it('reads typed prices', () => {
    expect(parsePrice('32,50')).toBe(32.5);
    expect(parsePrice('  ')).toBeNull();
    expect(parsePrice('-1')).toBeUndefined();
    expect(parsePrice('about 30')).toBeUndefined();
  });
});
