import { describe, expect, it } from 'vitest';
import { ownedMatch, ownedNote } from '../src/data/owned';
import { emptyRecord, type VinylRecord } from '../src/data/types';
import { readStats, singaporeSearches } from '../src/lookup/market';
import type { Candidate } from '../src/lookup/types';

const record = (change: Partial<VinylRecord>): VinylRecord => ({ ...emptyRecord(), artist: 'North Pier', title: 'Tidal Charts', ...change });
const candidate = (change: Partial<Candidate> = {}): Candidate => ({
  source: 'discogs', id: '1', artist: 'North Pier', title: 'Tidal Charts', year: 2016, country: '', label: '', catalogNumber: '',
  formatText: '', isVinyl: true, thumbUrl: '', barcode: '', ...change,
});
const linked = (discogsId: number) => ({ discogsId, mbid: '', coverUrl: '' });

describe('already owned', () => {
  it('knows the very release, by Discogs number or barcode', () => {
    expect(ownedNote(ownedMatch([record({ links: linked(1) })], candidate()))).toBe('In your collection');
    expect(ownedNote(ownedMatch([record({ barcode: '0602537347247' })], candidate({ barcode: '602537347247' })))).toBe('In your collection');
  });

  it('tells another pressing of the album apart', () => {
    const shelf = [record({ links: linked(2), barcode: '602537347247' })];
    expect(ownedNote(ownedMatch(shelf, candidate({ barcode: '602537347247' })))).toBe('You have this album');
  });

  it('says nothing about a record you do not have', () => {
    expect(ownedMatch([record({ title: 'Other' })], candidate())).toBeUndefined();
  });
});

describe('market prices', () => {
  it('reads the lowest price, or that none is for sale', () => {
    expect(readStats({ lowest_price: { value: 24.5 }, num_for_sale: 3 })).toEqual({ lowestUsd: 24.5, forSale: 3 });
    expect(readStats({ lowest_price: null, num_for_sale: null })).toEqual({ lowestUsd: null, forSale: 0 });
  });

  it('builds Singapore searches that are safe to open', () => {
    const urls = singaporeSearches('AC/DC', 'Back in Black?').map((s) => s.url);
    expect(urls[1]).toBe('https://www.carousell.sg/search/AC%2FDC%20Back%20in%20Black%3F%20vinyl');
    expect(urls.every((u) => new URL(u).protocol === 'https:')).toBe(true);
  });
});
