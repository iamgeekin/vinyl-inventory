import { describe, expect, it, vi } from 'vitest';
import { emptyRecord, type VinylRecord } from '../src/data/types';
import { discogsUrl, shareData, shareLink } from '../src/share/share';

const record = (discogsId: number | null, change: Partial<VinylRecord> = {}): VinylRecord => ({
  ...emptyRecord(),
  artist: 'Simon & Garfunkel',
  title: 'Bookends',
  links: { discogsId, mbid: '', coverUrl: '' },
  ...change,
});

describe('the link that is shared', () => {
  it('is the release the record is linked to', () => {
    expect(discogsUrl(record(249504))).toBe('https://www.discogs.com/release/249504');
  });

  it('is a search for the album when there is no linked release', () => {
    const url = new URL(discogsUrl(record(null)));
    expect(url.origin + url.pathname).toBe('https://www.discogs.com/search/');
    expect(Object.fromEntries(url.searchParams)).toEqual({ type: 'release', q: 'Simon & Garfunkel Bookends' });
  });

  it('carries nothing about your own copy', () => {
    const mine = record(7, {
      notes: 'Signed',
      purchase: { price: 90, currency: 'USD', date: '2026-01-01', store: 'Corner Wax' },
    });
    expect(shareData(mine)).toEqual({ title: 'Bookends by Simon & Garfunkel', url: 'https://www.discogs.com/release/7' });
  });
});

describe('sharing', () => {
  const data = shareData(record(7));
  const named = (name: string) => Object.assign(new Error(name), { name });
  const clipboard = (writeText = vi.fn(async () => {})) => ({ writeText }) as unknown as Clipboard;

  it('opens the share sheet where there is one', async () => {
    const share = vi.fn(async () => {});
    const board = clipboard();
    expect(await shareLink(data, { share, clipboard: board })).toBe('shared');
    expect(share).toHaveBeenCalledWith(data);
    expect(board.writeText).not.toHaveBeenCalled();
  });

  it('leaves it at that when the sheet is closed, or already open', async () => {
    for (const name of ['AbortError', 'InvalidStateError']) {
      const board = clipboard();
      expect(await shareLink(data, { share: async () => { throw named(name); }, clipboard: board })).toBe('dismissed');
      expect(board.writeText).not.toHaveBeenCalled();
    }
  });

  it('copies the link when there is no sheet, or it will not open', async () => {
    for (const share of [undefined, async () => { throw named('NotAllowedError'); }]) {
      const board = clipboard();
      expect(await shareLink(data, { share, clipboard: board })).toBe('copied');
      expect(board.writeText).toHaveBeenCalledWith('https://www.discogs.com/release/7');
    }
  });

  it('says when neither works', async () => {
    expect(await shareLink(data, {})).toBe('failed');
    const refused = clipboard(vi.fn(async () => { throw named('NotAllowedError'); }));
    expect(await shareLink(data, { clipboard: refused })).toBe('failed');
  });
});
