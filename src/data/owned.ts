import { barcodeVariants, cleanBarcode } from '../lookup/barcode';
import { findOwned } from '../lookup/lookup';
import type { Candidate } from '../lookup/types';
import type { VinylRecord } from './types';

export interface Owned {
  record: VinylRecord;
  /** True for this very release, by its Discogs number or barcode. False for the same album only. */
  exact: boolean;
}

/** The record on the shelf that a search result answers to, if any. */
export function ownedMatch(records: VinylRecord[], c: Candidate): Owned | undefined {
  const discogsId = c.source === 'discogs' ? Number(c.id) : null;
  const found = findOwned(records, { artist: c.artist, title: c.title, barcode: c.barcode, links: { discogsId } });
  const codes = new Set(barcodeVariants(cleanBarcode(c.barcode)));
  const exact = found.find((r) =>
    // Two different Discogs releases are different pressings, even when they share a barcode.
    discogsId && r.links.discogsId ? r.links.discogsId === discogsId : codes.has(cleanBarcode(r.barcode)),
  );
  const record = exact ?? found[0];
  return record && { record, exact: Boolean(exact) };
}

export const ownedNote = (match: Owned | undefined): string =>
  match ? (match.exact ? 'In your collection' : 'You have this album') : '';
