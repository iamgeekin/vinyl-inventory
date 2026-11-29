import type { VinylRecord } from '../data/types';

type Shareable = Pick<VinylRecord, 'artist' | 'title' | 'links'>;

/** The record's Discogs release, or a Discogs search for the album when it is not linked to one. */
export function discogsUrl({ artist, title, links }: Shareable): string {
  if (links.discogsId) return `https://www.discogs.com/release/${links.discogsId}`;
  const search = new URLSearchParams({ type: 'release', q: `${artist} ${title}`.trim() });
  return `https://www.discogs.com/search/?${search}`;
}

/**
 * What the share sheet is given. The link goes on its own, with no message beside
 * it, so that Copy gives a clean address. Nothing about your copy is included.
 */
export const shareData = (record: Shareable) => ({
  title: `${record.title} by ${record.artist}`,
  url: discogsUrl(record),
});

export type Shared = 'shared' | 'copied' | 'dismissed' | 'failed';

/** The parts of the browser that sharing uses, either of which it may lack. */
type Device = Partial<Pick<Navigator, 'share' | 'clipboard'>>;

/**
 * Opens the phone's own share sheet. A browser without one gets the link on its
 * clipboard. Call it straight from a tap, which both need.
 */
export async function shareLink(data: { title: string; url: string }, device: Device = navigator): Promise<Shared> {
  if (device.share) {
    try {
      await device.share(data);
      return 'shared';
    } catch (e) {
      // Closing the sheet, or tapping again while it is open, is not a failure.
      if (['AbortError', 'InvalidStateError'].includes((e as Error).name)) return 'dismissed';
    }
  }
  try {
    await device.clipboard!.writeText(data.url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
