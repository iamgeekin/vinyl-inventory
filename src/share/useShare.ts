import { useToast } from '../components/Toast';
import type { VinylRecord } from '../data/types';
import { shareData, shareLink } from './share';

/** Shares a record's Discogs link, saying so when it could only be copied. */
export function useShare() {
  const toast = useToast();
  return async (record: VinylRecord) => {
    const outcome = await shareLink(shareData(record));
    if (outcome === 'copied') toast('Discogs link copied');
    else if (outcome === 'failed') toast('The link could not be shared.');
  };
}
