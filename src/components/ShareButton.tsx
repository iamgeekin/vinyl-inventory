import type { VinylRecord } from '../data/types';
import { useShare } from '../share/useShare';
import { ShareIcon } from './Icons';

/** The round Share button at the top of a record's page. */
export function ShareButton({ record }: { record: VinylRecord }) {
  const share = useShare();
  return (
    <button type="button" className="round-button" aria-label="Share" onClick={() => share(record)}>
      <ShareIcon />
    </button>
  );
}
