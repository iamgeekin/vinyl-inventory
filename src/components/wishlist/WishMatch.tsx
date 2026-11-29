import { Link } from 'react-router-dom';
import { FIT_NOTES, lookingFor, matchWish, priceLimit, releaseOf, type Fit, type WishedRecord } from '../../data/wishlist';
import type { Candidate } from '../../lookup/types';
import { useApp } from '../../state/AppContext';
import { Cover } from '../Cover';
import { HeartFillIcon } from '../Icons';
import { useWishActions } from './WishActions';

const CLOSEST: Fit[] = ['exact', 'fits', 'other'];

/** What you want to know in a shop: that a scan found something on your wishlist, and your limit. */
export function WishMatch({ candidates }: { candidates: Candidate[] }) {
  const { wishes } = useApp();
  const { buy } = useWishActions();
  const matches = candidates
    .map((c) => matchWish(wishes, releaseOf(c)))
    .filter((m): m is { record: WishedRecord; fit: Fit } => Boolean(m))
    .sort((a, b) => CLOSEST.indexOf(a.fit) - CLOSEST.indexOf(b.fit));
  if (!matches.length) return null;
  const { record, fit } = matches[0];

  return (
    <section className="card match" aria-label="Match on your wishlist">
      <p className="match-flag" role="status">
        <HeartFillIcon />
        <span>{FIT_NOTES[fit]}</span>
      </p>
      <div className="match-row">
        <Cover record={record} alt="" />
        <div>
          <p className="result-title">{record.title}</p>
          <p className="muted small">{[record.artist, record.year].filter(Boolean).join(' · ')}</p>
          <p className="match-price">{priceLimit(record)}</p>
          <p className="muted small">{lookingFor(record)}</p>
        </div>
      </div>
      {record.wish.note && <p className="small">{record.wish.note}</p>}
      {fit === 'exact' && (
        <button type="button" className="button primary wide" onClick={() => buy(record.id)}>Mark as Bought</button>
      )}
      {/* The scanned pressing is not the saved one, so it is added with its own details. */}
      {fit === 'fits' && <p className="muted small">Choose your pressing below to add it. It then leaves your wishlist.</p>}
      <Link className="button wide" to={`/wish/${record.id}`}>View Wish</Link>
    </section>
  );
}
