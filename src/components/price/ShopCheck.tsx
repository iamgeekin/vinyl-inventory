import { Link } from 'react-router-dom';
import { ownedMatch, ownedNote } from '../../data/owned';
import { matchWish, releaseOf } from '../../data/wishlist';
import type { Candidate } from '../../lookup/types';
import { useApp } from '../../state/AppContext';
import { Cover } from '../Cover';
import { PriceCheck } from './PriceCheck';

/** What a scan in a shop should tell you: whether you have it, and what it goes for. */
export function ShopCheck({ candidates }: { candidates: Candidate[] }) {
  const { records, wishes } = useApp();
  const matches = candidates.map((c) => ownedMatch(records, c)).filter((m) => m !== undefined);
  const owned = matches.find((m) => m.exact) ?? matches[0];
  const priced = candidates.find((c) => c.source === 'discogs') ?? candidates[0];
  const wish = matchWish(wishes, releaseOf(priced))?.record;
  const max = wish?.wish.maxPrice;

  return (
    <>
      {owned && (
        <section className="card match" aria-label="Already in your collection">
          <p className="match-flag" role="status">{ownedNote(owned)}</p>
          <div className="match-row">
            <Cover record={owned.record} alt="" />
            <div>
              <p className="result-title">{owned.record.title}</p>
              <p className="muted small">{[owned.record.artist, owned.record.year].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <Link className="button wide" to={`/record/${owned.record.id}`}>View Record</Link>
        </section>
      )}
      <section className="card" aria-label="Price check">
        <h2>Price check</h2>
        <p className="muted small">
          {[priced.title, priced.year, priced.country, priced.catalogNumber].filter(Boolean).join(' · ')}
        </p>
        <PriceCheck
          key={`${priced.source}:${priced.id}`}
          artist={priced.artist}
          title={priced.title}
          releaseId={priced.source === 'discogs' ? Number(priced.id) : null}
          limit={wish && typeof max === 'number' ? { max, currency: wish.purchase.currency } : undefined}
          auto
        />
      </section>
    </>
  );
}
