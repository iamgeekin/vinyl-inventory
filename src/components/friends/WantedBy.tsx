import { Link } from 'react-router-dom';
import { PRIORITY_LABELS, type Fit, type Release } from '../../data/wishlist';
import { wantedLines } from '../../friends/text';
import { useWanted } from '../../friends/useWanted';
import type { Wanter } from '../../friends/wanted';
import { PeopleIcon } from '../Icons';

/** The line under a record in a list that says which friends want it. Nothing when none do. */
export function WantedLines({ wanters, what }: { wanters: readonly Wanter[]; what?: string }) {
  return (
    <>
      {wantedLines(wanters, what).map((line) => (
        <span key={line.text} className={line.other ? 'wanted other small' : 'wanted small'}>
          <PeopleIcon />
          {line.text}
        </span>
      ))}
    </>
  );
}

/** Which pressing the friend is after, said from where this record stands. */
const pressingOf = (fit: Fit, anyPressing: boolean) =>
  fit === 'other' ? 'A different pressing' : fit === 'exact' && !anyPressing ? 'This pressing' : 'Any pressing';

/** On a record's own page: who wants it, how much, and the way to their wish. */
export function WantedBySection({ release }: { release: Release }) {
  const wanted = useWanted();
  const wanters = wanted(release);
  if (!wanters.length) return null;
  return (
    <section className="side" aria-label="Wanted by friends">
      <h2>Wanted by</h2>
      <div className="details">
        {wanters.map(({ friend, wish, fit }) => (
          <Link key={friend.id} to={`/friend/${friend.id}/wish/${encodeURIComponent(wish.id)}`} draggable={false}>
            <span className="result-title">{friend.name}</span>
            <span className="muted">
              {PRIORITY_LABELS[wish.priority]} · {pressingOf(fit, wish.anyPressing)}
            </span>
          </Link>
        ))}
      </div>
      <p className="footnote">As each list was when you last opened it. Open a friend’s list to bring it up to date.</p>
    </section>
  );
}
